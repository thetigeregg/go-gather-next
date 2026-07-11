import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputSwitchModule } from 'primeng/inputswitch';
import { PresetQuery, PresetQueryGroup, PresetQueryRule, SearchTermData } from '@go-gather/shared';
import { compilePresetQuery } from '../../search-engine/preset-query.compiler';
import {
  TermCatalogEntry,
  TERM_CATALOG,
  getTermCatalogEntry,
} from '../../search-engine/search-term-catalog';
import { UserDataService } from '../../services/user-data.service';

/** Local editing shape for a numeric-range/statRating rule value, since a
 * `p-inputNumber` pair edits min/max separately before they're assembled
 * back into `SearchTermData`'s `{ min?, max? } | number` union on save. */
interface EditableRule {
  rule: PresetQueryRule;
  catalogEntry: TermCatalogEntry;
  /** Independently selectable so a user can switch category first (to see a
   * different set of kinds to pick from) without that alone changing the
   * rule's actual term — only picking a kind via `ruleKindChanged` does. */
  selectedCategory: string;
  freeTextValue: string;
  enumValue: string;
  numericField: string;
  numericExact: number | null;
  numericMin: number | null;
  numericMax: number | null;
  numericUseRange: boolean;
  statRatingField: string;
  statRatingValue: number;
  smallEnumValue: number;
}

interface EditableGroup {
  group: PresetQueryGroup;
  rules: EditableRule[];
}

function newId(): string {
  return crypto.randomUUID();
}

function defaultValueForCatalogEntry(catalogEntry: TermCatalogEntry): SearchTermData {
  switch (catalogEntry.kind) {
    case 'weather':
      return { kind: 'weather' };
    case 'special':
      return { kind: 'special' };
    case 'tag':
      return { kind: 'tag', value: '' };
    case 'hasTag':
      return { kind: 'hasTag' };
    case 'region':
      return { kind: 'region', value: catalogEntry.enumOptions?.[0] ?? '' };
    case 'keyword':
      return { kind: 'keyword', value: catalogEntry.enumOptions?.[0] ?? '' };
    case 'gender':
      return { kind: 'gender', value: catalogEntry.enumOptions?.[0] ?? '' };
    case 'size':
      return { kind: 'size', value: catalogEntry.enumOptions?.[0] ?? '' };
    case 'raidOrigin':
      return { kind: 'raidOrigin', value: catalogEntry.enumOptions?.[0] ?? '' };
    case 'numeric':
      return { kind: 'numeric', field: catalogEntry.fieldOptions?.[0] ?? 'cp', value: 0 };
    case 'statRating':
      return { kind: 'statRating', field: catalogEntry.fieldOptions?.[0] ?? 'hp', value: 0 };
    case 'appraisalStars':
      return { kind: 'appraisalStars', value: catalogEntry.smallEnumRange?.min ?? 1 };
    case 'buddyLevel':
      return { kind: 'buddyLevel', value: catalogEntry.smallEnumRange?.min ?? 0 };
    case 'megaLevel':
      return { kind: 'megaLevel', value: catalogEntry.smallEnumRange?.min ?? 0 };
    case 'name':
      return { kind: 'name', value: '' };
    case 'family':
      return { kind: 'family', value: '' };
    case 'nickname':
      return { kind: 'nickname', value: '' };
    case 'type':
      return { kind: 'type', value: '' };
    case 'move':
      return { kind: 'move', value: '' };
    case 'moveType':
      return { kind: 'moveType', value: '' };
    case 'fastMoveType':
      return { kind: 'fastMoveType', value: '' };
    case 'chargedMoveType':
      return { kind: 'chargedMoveType', value: '' };
    case 'secondChargedMoveType':
      return { kind: 'secondChargedMoveType', value: '' };
    case 'weakAgainst':
      return { kind: 'weakAgainst', value: '' };
    case 'superEffectiveAgainst':
      return { kind: 'superEffectiveAgainst', value: '' };
    case 'raw':
      return { kind: 'raw', value: '' };
  }
}

/** Writes `term`'s value onto an already-constructed `EditableRule`'s
 * form-field properties (freeTextValue, enumValue, numeric fields, etc).
 * Split out from `toEditableRule` so the deferred-value workaround (see
 * ngOnChanges) can re-apply just the value half a tick later, onto the same
 * object, without rebuilding `catalogEntry`/`selectedCategory`. */
function applyTermValue(editable: EditableRule, term: SearchTermData): void {
  switch (term.kind) {
    case 'name':
    case 'family':
    case 'nickname':
    case 'tag':
    case 'type':
    case 'move':
    case 'moveType':
    case 'fastMoveType':
    case 'chargedMoveType':
    case 'secondChargedMoveType':
    case 'weakAgainst':
    case 'superEffectiveAgainst':
    case 'raw':
      editable.freeTextValue = term.value;
      break;
    case 'region':
    case 'keyword':
    case 'gender':
    case 'size':
    case 'raidOrigin':
      editable.enumValue = term.value;
      break;
    case 'numeric':
      editable.numericField = term.field;
      if (typeof term.value === 'number') {
        editable.numericExact = term.value;
        editable.numericUseRange = false;
      } else {
        editable.numericMin = term.value.min ?? null;
        editable.numericMax = term.value.max ?? null;
        editable.numericUseRange = true;
      }
      break;
    case 'statRating':
      editable.statRatingField = term.field;
      editable.statRatingValue = term.value;
      break;
    case 'appraisalStars':
    case 'buddyLevel':
    case 'megaLevel':
      editable.smallEnumValue = term.value;
      break;
    case 'weather':
    case 'special':
    case 'hasTag':
      break;
  }
}

function toEditableRule(rule: PresetQueryRule): EditableRule {
  const catalogEntry = getTermCatalogEntry(rule.term.kind);

  const editable: EditableRule = {
    rule,
    catalogEntry,
    selectedCategory: catalogEntry.category,
    freeTextValue: '',
    enumValue: '',
    numericField: catalogEntry.fieldOptions?.[0] ?? '',
    numericExact: null,
    numericMin: null,
    numericMax: null,
    numericUseRange: false,
    statRatingField: catalogEntry.fieldOptions?.[0] ?? '',
    statRatingValue: 0,
    smallEnumValue: catalogEntry.smallEnumRange?.min ?? 0,
  };

  applyTermValue(editable, rule.term);

  return editable;
}

/** Assembles the current edit-form fields back into a `SearchTermData`,
 * matching the kind stored on `editable.catalogEntry`. */
function toSearchTermData(editable: EditableRule): SearchTermData {
  const kind = editable.catalogEntry.kind;

  switch (kind) {
    case 'name':
    case 'family':
    case 'nickname':
    case 'tag':
    case 'type':
    case 'move':
    case 'moveType':
    case 'fastMoveType':
    case 'chargedMoveType':
    case 'secondChargedMoveType':
    case 'weakAgainst':
    case 'superEffectiveAgainst':
    case 'raw':
      return { kind, value: editable.freeTextValue } as SearchTermData;
    case 'region':
    case 'keyword':
    case 'gender':
    case 'size':
    case 'raidOrigin':
      return { kind, value: editable.enumValue } as SearchTermData;
    case 'numeric':
      return {
        kind: 'numeric',
        field: editable.numericField,
        value: editable.numericUseRange
          ? {
              min: editable.numericMin ?? undefined,
              max: editable.numericMax ?? undefined,
            }
          : (editable.numericExact ?? 0),
      };
    case 'statRating':
      return { kind: 'statRating', field: editable.statRatingField, value: editable.statRatingValue };
    case 'appraisalStars':
    case 'buddyLevel':
    case 'megaLevel':
      return { kind, value: editable.smallEnumValue } as SearchTermData;
    case 'weather':
      return { kind: 'weather' };
    case 'special':
      return { kind: 'special' };
    case 'hasTag':
      return { kind: 'hasTag' };
  }
}

@Component({
  selector: 'app-preset-query-editor',
  standalone: true,
  imports: [
    DialogModule,
    ButtonModule,
    FormsModule,
    DropdownModule,
    InputTextModule,
    InputNumberModule,
    InputSwitchModule,
  ],
  templateUrl: './preset-query-editor.component.html',
  styleUrl: './preset-query-editor.component.scss',
})
export class PresetQueryEditorComponent implements OnChanges {
  @Input() visible = false;
  @Input() preset: PresetQuery | null = null;

  @Output() save = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  readonly termCatalog = TERM_CATALOG;
  readonly termCategories = [...new Set(TERM_CATALOG.map(entry => entry.category))];

  name = '';
  groups: EditableGroup[] = [];
  userTags: string[] = [];
  previewString: string | null = null;
  /** Empirically confirmed in-game: a negated tag (`!#...`) anywhere before
   * a comma breaks the comma's OR-split — everything after that comma gets
   * ignored, even though the string's own precedence rules (comma binds
   * looser than &) say it shouldn't. Verified directly: `a,b&!#tag` return
   * counts add up correctly (union), but `a&!#tag,b` and `a&!#tag,b&!#tag`
   * both collapse to just `a&!#tag`'s count — a real Pokemon GO search-bar
   * parser quirk, not a bug in this app's query engine. Only the LAST group
   * is safe to contain a negated tag; this flag warns when an earlier one
   * does. */
  hasUnsafeNegatedTagBeforeOr = false;

  constructor(private userDataService: UserDataService) {
    this.userTags = this.userDataService.getUserSettings().userTags;
  }

  ngOnChanges(): void {
    if (!this.visible) {
      return;
    }

    this.userTags = this.userDataService.getUserSettings().userTags;

    if (this.preset) {
      this.name = this.preset.name;
      this.groups = this.preset.groups.map(group => ({
        group,
        rules: group.rules.map(rule => toEditableRule(rule)),
      }));
    } else {
      this.name = '';
      this.groups = [{ group: { id: newId(), rules: [] }, rules: [] }];
    }

    this.updatePreview();
  }

  termsForCategory(category: string): TermCatalogEntry[] {
    return this.termCatalog.filter(entry => entry.category === category);
  }

  addGroup(): void {
    this.groups.push({ group: { id: newId(), rules: [] }, rules: [] });
    this.updatePreview();
  }

  removeGroup(group: EditableGroup): void {
    this.groups = this.groups.filter(candidate => candidate !== group);
    this.updatePreview();
  }

  addRule(group: EditableGroup): void {
    const catalogEntry = this.termCatalog[0];
    const term = defaultValueForCatalogEntry(catalogEntry);
    const rule: PresetQueryRule = { id: newId(), term, negate: false };

    group.rules.push(toEditableRule(rule));
    this.updatePreview();
  }

  removeRule(group: EditableGroup, rule: EditableRule): void {
    group.rules = group.rules.filter(candidate => candidate !== rule);
    this.updatePreview();
  }

  ruleCategoryChanged(rule: EditableRule, category: string): void {
    rule.selectedCategory = category;

    // Guards against resetting the rule's term/value when this fires with
    // the rule's own current category (e.g. a spurious re-emit from the
    // dropdown during initial render) — only actually switching category
    // should reset the term to that category's first kind.
    if (category === rule.catalogEntry.category) {
      return;
    }

    const firstKindInCategory = this.termsForCategory(category)[0];
    this.ruleKindChanged(rule, firstKindInCategory.kind);
  }

  ruleKindChanged(rule: EditableRule, kind: SearchTermData['kind']): void {
    // Guards against resetting the rule's value when this fires with the
    // rule's own current kind — PrimeNG's p-dropdown can spuriously re-emit
    // (ngModelChange) with the already-selected value during its own
    // initial render (its [options] and [ngModel] don't always settle in
    // the same change-detection pass), and without this guard that wiped
    // out a freshly-loaded rule's value (e.g. a saved tag) back to blank
    // the moment the editor opened for editing, before the user touched
    // anything.
    if (kind === rule.catalogEntry.kind) {
      return;
    }

    const catalogEntry = getTermCatalogEntry(kind);
    const term = defaultValueForCatalogEntry(catalogEntry);
    const replacement = toEditableRule({ id: rule.rule.id, term, negate: rule.rule.negate });

    Object.assign(rule, replacement);
    this.updatePreview();
  }

  updatePreview(): void {
    const preset = this.buildPresetQuery();
    this.previewString = compilePresetQuery(preset);

    // Only groups before the last one matter — a negated tag in the final
    // group has no comma after it to break.
    const nonFinalGroups = this.groups.slice(0, -1);
    this.hasUnsafeNegatedTagBeforeOr = nonFinalGroups.some(editableGroup =>
      editableGroup.rules.some(
        rule => rule.rule.negate && (rule.catalogEntry.kind === 'tag' || rule.catalogEntry.kind === 'hasTag')
      )
    );
  }

  private buildPresetQuery(): PresetQuery {
    return {
      id: this.preset?.id ?? newId(),
      name: this.name,
      groups: this.groups.map(editableGroup => ({
        id: editableGroup.group.id,
        rules: editableGroup.rules.map(editableRule => ({
          id: editableRule.rule.id,
          term: toSearchTermData(editableRule),
          negate: editableRule.rule.negate,
        })),
      })),
    };
  }

  saveClicked(): void {
    const preset = this.buildPresetQuery();
    const userSettings = this.userDataService.getUserSettings();
    const existingIndex = userSettings.presetQueries.findIndex(candidate => candidate.id === preset.id);

    const presetQueries =
      existingIndex === -1
        ? [...userSettings.presetQueries, preset]
        : userSettings.presetQueries.map(candidate =>
            candidate.id === preset.id ? preset : candidate
          );

    this.userDataService.updateUserSettings({ presetQueries });
    this.save.emit();
  }

  cancelClicked(): void {
    this.cancel.emit();
  }
}

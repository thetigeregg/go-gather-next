import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ImageModule } from 'primeng/image';
import { PrimeIcons } from 'primeng/api';
import { SelectButtonChangeEvent, SelectButtonModule } from 'primeng/selectbutton';
import { CatalogEntry } from '@go-gather/shared';
import { UserDataService, UserSettings } from '../../services/user-data.service';

const SPRITE_PLACEHOLDER_URL = '/sprite-placeholder.png';

@Component({
  selector: 'app-gather-entry',
  standalone: true,
  imports: [SelectButtonModule, FormsModule, CommonModule, ImageModule],
  templateUrl: './gather-entry.component.html',
  styleUrl: './gather-entry.component.scss',
})
export class GatherEntryComponent {
  @Input() userSettings!: UserSettings;
  @Input() speciesName!: string;
  /** Whether any sibling in this card's row has a distinct form name — if
   * none do, the header can collapse instead of reserving blank space for
   * text that will never appear in this row. */
  @Input() reserveNameSpace = true;
  _entry!: CatalogEntry;
  caught = false;
  spriteSrc = SPRITE_PLACEHOLDER_URL;

  @Input()
  set entry(value: CatalogEntry) {
    this._entry = value;
    this.spriteSrc = value.imgUrl || SPRITE_PLACEHOLDER_URL;

    this.caughtButtonOptions = [{ icon: this.getCaughtButtonIcon(), value: true }];

    const caughtState = this.userDataService.getItemState(this._entry.id);

    this.caught = caughtState;
    this.caughtButtonSelections = caughtState ? [true] : [];
  }

  get entry(): CatalogEntry {
    return this._entry;
  }

  onSpriteError(): void {
    this.spriteSrc = SPRITE_PLACEHOLDER_URL;
  }

  caughtButtonOptions: { icon: PrimeIcons; value: boolean }[] = [];
  caughtButtonSelections: boolean[] = [];

  constructor(private userDataService: UserDataService) {}

  onCaughtButtonOptionClick(clickEvent: SelectButtonChangeEvent): void {
    clickEvent?.originalEvent?.stopPropagation();

    const newValue = clickEvent.value as boolean[];
    const newCaughtState = newValue.length === 1;
    this.caught = newCaughtState;

    this.userDataService.setEntryState(this._entry.id, newCaughtState);
  }

  entryCardClicked(event: Event): void {
    event.stopPropagation();

    const newCaughtState = !(this.caughtButtonSelections.length > 0);
    this.caught = newCaughtState;
    this.caughtButtonSelections = newCaughtState ? [true] : [];

    this.userDataService.setEntryState(this._entry.id, newCaughtState);
  }

  getCaughtButtonIcon(): PrimeIcons {
    if (this._entry.isShiny) {
      return PrimeIcons.SPARKLES;
    }

    if (this._entry.isFemale) {
      return PrimeIcons.VENUS;
    }

    return PrimeIcons.CHECK_CIRCLE;
  }
}

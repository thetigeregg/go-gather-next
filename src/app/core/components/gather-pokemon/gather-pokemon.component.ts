import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  NgZone,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { CatalogEntry } from '@go-gather/shared';
import { GatherEntryComponent } from '../gather-entry/gather-entry.component';
import { SpeciesGroup } from '../../services/filter.service';
import { UserSettings } from '../../services/user-data.service';

// Must match .gather-entry-card's fixed flex-basis and .poke-entry-row's
// gap in gather-entry.component.scss / gather-pokemon.component.scss — used
// to compute how many cards actually fit per row at the panel's current
// measured width, so rows stay full-width-filling at any window size
// instead of being capped at an arbitrary fixed count.
const CARD_WIDTH_PX = 140;
const CARD_GAP_PX = 16;
const MIN_ENTRIES_PER_ROW = 1;

export interface EntryRow {
  entries: CatalogEntry[];
  /** False when every entry in this row shares the species' plain name
   * (e.g. a row of just the base + shiny forms) — lets the header collapse
   * instead of reserving blank space no card in the row will ever fill. */
  hasNamedEntry: boolean;
}

@Component({
  selector: 'app-gather-pokemon',
  standalone: true,
  imports: [CardModule, DividerModule, GatherEntryComponent, CommonModule],
  templateUrl: './gather-pokemon.component.html',
  styleUrl: './gather-pokemon.component.scss',
})
export class GatherPokemonComponent implements AfterViewInit, OnDestroy {
  @ViewChild('entryList') entryListRef?: ElementRef<HTMLElement>;

  private _speciesGroup!: SpeciesGroup;
  @Input() userSettings!: UserSettings;

  entryRows: EntryRow[] = [];

  private entriesPerRow = MIN_ENTRIES_PER_ROW;
  private resizeObserver?: ResizeObserver;

  constructor(private ngZone: NgZone) {}

  @Input()
  set speciesGroup(value: SpeciesGroup) {
    this._speciesGroup = value;
    this.rechunk();
  }

  get speciesGroup(): SpeciesGroup {
    return this._speciesGroup;
  }

  ngAfterViewInit(): void {
    if (!this.entryListRef) {
      return;
    }

    // ResizeObserver callbacks fire outside Angular's zone; re-entering it
    // only when the computed column count actually changes (not on every
    // pixel of a window resize) keeps this from triggering excess change
    // detection while dragging the window.
    this.resizeObserver = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width;
      if (width === undefined) {
        return;
      }

      const nextEntriesPerRow = this.computeEntriesPerRow(width);
      if (nextEntriesPerRow !== this.entriesPerRow) {
        this.ngZone.run(() => {
          this.entriesPerRow = nextEntriesPerRow;
          this.rechunk();
        });
      }
    });

    this.resizeObserver.observe(this.entryListRef.nativeElement);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  private computeEntriesPerRow(availableWidth: number): number {
    const perCardWidth = CARD_WIDTH_PX + CARD_GAP_PX;
    const fitted = Math.floor((availableWidth + CARD_GAP_PX) / perCardWidth);
    return Math.max(MIN_ENTRIES_PER_ROW, fitted);
  }

  private rechunk(): void {
    if (!this._speciesGroup) {
      return;
    }
    this.entryRows = this.chunkIntoRows(
      this._speciesGroup.entries,
      this._speciesGroup.speciesName,
      this.entriesPerRow
    );
  }

  private chunkIntoRows(entries: CatalogEntry[], speciesName: string, rowSize: number): EntryRow[] {
    const rows: EntryRow[] = [];

    for (let i = 0; i < entries.length; i += rowSize) {
      const rowEntries = entries.slice(i, i + rowSize);
      rows.push({
        entries: rowEntries,
        hasNamedEntry: rowEntries.some(entry => entry.name !== speciesName),
      });
    }

    return rows;
  }
}

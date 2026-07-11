import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChipsModule } from 'primeng/chips';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { ExportBundle } from '@go-gather/shared';
import { UserDataService } from '../../services/user-data.service';

@Component({
  selector: 'app-settings-dialog',
  standalone: true,
  imports: [DialogModule, ChipsModule, FormsModule, ButtonModule],
  templateUrl: './settings-dialog.component.html',
  styleUrl: './settings-dialog.component.scss',
})
export class SettingsDialogComponent {
  @ViewChild('importFileInput') importFileInput?: ElementRef<HTMLInputElement>;

  private _visible = false;

  @Input() set visible(newVisible: boolean) {
    if (newVisible) {
      const userSettings = this.userDataService.getUserSettings();
      this.patterns = [...userSettings.excludedNamePatterns];
      this.dexNumbers = userSettings.excludedDexNumbers.map(String);
      this.shinyDexNumbers = userSettings.excludedShinyDexNumbers.map(String);
      this.userTags = [...userSettings.userTags];
    }

    this._visible = newVisible;
  }

  get visible(): boolean {
    return this._visible;
  }

  @Output() hide = new EventEmitter<void>();

  patterns: string[] = [];
  dexNumbers: string[] = [];
  shinyDexNumbers: string[] = [];
  userTags: string[] = [];

  constructor(private userDataService: UserDataService) {}

  patternsChanged(): void {
    this.userDataService.updateUserSettings({ excludedNamePatterns: this.patterns });
  }

  dexNumbersChanged(): void {
    // Non-numeric entries (e.g. a stray typo) are dropped rather than
    // stored, so the exclusion filter never has to guard against them.
    this.dexNumbers = this.dexNumbers.filter(value => /^\d+$/.test(value.trim()));
    const excludedDexNumbers = this.dexNumbers.map(Number);
    this.userDataService.updateUserSettings({ excludedDexNumbers });
  }

  shinyDexNumbersChanged(): void {
    this.shinyDexNumbers = this.shinyDexNumbers.filter(value => /^\d+$/.test(value.trim()));
    const excludedShinyDexNumbers = this.shinyDexNumbers.map(Number);
    this.userDataService.updateUserSettings({ excludedShinyDexNumbers });
  }

  userTagsChanged(): void {
    this.userDataService.updateUserSettings({ userTags: this.userTags });
  }

  exportBundle(): void {
    const bundle = this.userDataService.exportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `go-gather-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();

    URL.revokeObjectURL(url);
  }

  triggerImport(): void {
    this.importFileInput?.nativeElement.click();
  }

  onImportFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) {
      return;
    }

    file
      .text()
      .then(text => {
        const bundle = this.parseExportBundle(JSON.parse(text));

        this.userDataService.importBundle(bundle).subscribe({
          next: () => {
            const userSettings = this.userDataService.getUserSettings();
            this.patterns = [...userSettings.excludedNamePatterns];
            this.dexNumbers = userSettings.excludedDexNumbers.map(String);
            this.shinyDexNumbers = userSettings.excludedShinyDexNumbers.map(String);
            this.userTags = [...userSettings.userTags];
          },
          error: err => console.error('Failed to import data', err),
        });
      })
      .catch(err => console.error('Failed to read import file', err));
  }

  /** Accepts either the current bundle format or a bare progress-entry array
   * from before excluded patterns were included in exports, so an older
   * backup file can still be imported. */
  private parseExportBundle(parsed: unknown): ExportBundle {
    if (Array.isArray(parsed)) {
      return {
        version: 1,
        exportedAt: new Date().toISOString(),
        progress: parsed,
        excludedNamePatterns: this.userDataService.getUserSettings().excludedNamePatterns,
        excludedDexNumbers: this.userDataService.getUserSettings().excludedDexNumbers,
        excludedShinyDexNumbers: this.userDataService.getUserSettings().excludedShinyDexNumbers,
        userTags: this.userDataService.getUserSettings().userTags,
        presetQueries: this.userDataService.getUserSettings().presetQueries,
      };
    }

    if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray((parsed as ExportBundle).progress)
    ) {
      const bundle = parsed as ExportBundle;
      return {
        version: 1,
        exportedAt: bundle.exportedAt ?? new Date().toISOString(),
        progress: bundle.progress,
        excludedNamePatterns: bundle.excludedNamePatterns ?? [],
        excludedDexNumbers: bundle.excludedDexNumbers ?? [],
        excludedShinyDexNumbers: bundle.excludedShinyDexNumbers ?? [],
        userTags: bundle.userTags ?? [],
        presetQueries: bundle.presetQueries ?? [],
      };
    }

    throw new Error('Unrecognized backup file format');
  }

  dialogHidden(): void {
    this.hide.emit();
  }
}

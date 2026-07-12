import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChipsModule } from 'primeng/chips';
import { DialogModule } from 'primeng/dialog';
import { UserDataService } from '../../services/user-data.service';

@Component({
  selector: 'app-settings-dialog',
  standalone: true,
  imports: [DialogModule, ChipsModule, FormsModule],
  templateUrl: './settings-dialog.component.html',
  styleUrl: './settings-dialog.component.scss',
})
export class SettingsDialogComponent {
  private _visible = false;

  @Input() set visible(newVisible: boolean) {
    if (newVisible) {
      const userSettings = this.userDataService.getUserSettings();
      this.patterns = [...userSettings.excludedNamePatterns];
      this.dexNumbers = userSettings.excludedDexNumbers.map(String);
      this.shinyDexNumbers = userSettings.excludedShinyDexNumbers.map(String);
      this.shinyPatterns = [...userSettings.excludedShinyNamePatterns];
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
  shinyPatterns: string[] = [];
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

  shinyPatternsChanged(): void {
    this.userDataService.updateUserSettings({ excludedShinyNamePatterns: this.shinyPatterns });
  }

  userTagsChanged(): void {
    this.userDataService.updateUserSettings({ userTags: this.userTags });
  }

  dialogHidden(): void {
    this.hide.emit();
  }
}

import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { PresetQuery } from '@go-gather/shared';
import { compilePresetQuery } from '../../search-engine/preset-query.compiler';
import { SearchStringComponent } from '../search-string/search-string.component';
import { SearchStringConfig } from '../search-strings-dialog/search-strings-dialog.component';
import { PresetQueryEditorComponent } from '../preset-query-editor/preset-query-editor.component';
import { UserDataService } from '../../services/user-data.service';

interface PresetQueryRow {
  preset: PresetQuery;
  config: SearchStringConfig;
}

@Component({
  selector: 'app-preset-queries-dialog',
  standalone: true,
  imports: [DialogModule, ButtonModule, SearchStringComponent, PresetQueryEditorComponent],
  templateUrl: './preset-queries-dialog.component.html',
  styleUrl: './preset-queries-dialog.component.scss',
})
export class PresetQueriesDialogComponent {
  private _visible = false;

  @Input() set visible(newVisible: boolean) {
    if (newVisible) {
      this.refreshRows();
    }

    this._visible = newVisible;
  }

  get visible(): boolean {
    return this._visible;
  }

  @Output() hide = new EventEmitter<void>();

  rows: PresetQueryRow[] = [];
  showEditor = false;
  editingPreset: PresetQuery | null = null;

  constructor(private userDataService: UserDataService) {}

  private refreshRows(): void {
    this.rows = this.userDataService.getUserSettings().presetQueries.map(preset => ({
      preset,
      config: {
        name: preset.name,
        value: compilePresetQuery(preset) ?? '(no rules yet)',
      },
    }));
  }

  newPreset(): void {
    this.editingPreset = null;
    this.showEditor = true;
  }

  editPreset(preset: PresetQuery): void {
    this.editingPreset = preset;
    this.showEditor = true;
  }

  deletePreset(preset: PresetQuery): void {
    if (!confirm(`Delete preset "${preset.name}"?`)) {
      return;
    }

    const userSettings = this.userDataService.getUserSettings();
    const presetQueries = userSettings.presetQueries.filter(candidate => candidate.id !== preset.id);

    this.userDataService.updateUserSettings({ presetQueries });
    this.refreshRows();
  }

  editorSaved(): void {
    this.showEditor = false;
    this.editingPreset = null;
    this.refreshRows();
  }

  editorCancelled(): void {
    this.showEditor = false;
    this.editingPreset = null;
  }

  dialogHidden(): void {
    this.hide.emit();
  }
}

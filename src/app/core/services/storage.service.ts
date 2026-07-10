import { Injectable } from '@angular/core';
import { UserSettings } from './user-data.service';

const SETTINGS_KEY = 'settings';

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  setSettings(settings: UserSettings): void {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  getSettings(): UserSettings | null {
    const item = localStorage.getItem(SETTINGS_KEY);
    return item ? (JSON.parse(item) as UserSettings) : null;
  }
}

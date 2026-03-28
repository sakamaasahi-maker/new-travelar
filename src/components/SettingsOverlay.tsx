"use client";

import { FaTimes, FaCog, FaCalendarPlus } from "react-icons/fa";
import styles from "../app/page.module.css";
import { UserSettings } from "../types";

interface SettingsOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  userSettings: UserSettings;
  saveSettings: (settings: UserSettings) => void;
}

export default function SettingsOverlay({ isOpen, onClose, userSettings, saveSettings }: SettingsOverlayProps) {
  if (!isOpen) return null;

  return (
    <div className={`fade-in ${styles.overlay}`}>
      <div className={`glass ${styles.settingsCard}`}>
        <div className={styles.settingsHeader}>
          <h3>設定</h3>
          <button className={styles.iconButton} onClick={onClose}><FaTimes /></button>
        </div>
        
        <div className={styles.settingsScroll}>
          <div className={styles.settingsSection}>
            <h4><FaCog style={{marginRight: '0.5rem'}} /> デザイン</h4>
            <div className={styles.settingsRow}>
              <label>テーマカラー</label>
              <div className={styles.themeGrid}>
                {(["monotone", "ocean", "forest", "sunset"] as const).map(t => (
                  <button 
                    key={t} 
                    className={`${styles.themeOption} ${userSettings.theme === t ? styles.active : ''} ${styles[`theme_${t}`]}`}
                    onClick={() => saveSettings({...userSettings, theme: t})}
                    title={t}
                  />
                ))}
              </div>
            </div>
            <div className={styles.settingsRow}>
              <label>配色</label>
              <div className={styles.tabGroup}>
                {(["light", "dark", "system"] as const).map(s => (
                  <button 
                    key={s} 
                    className={`${styles.tabItem} ${userSettings.colorScheme === s ? styles.active : ''}`}
                    onClick={() => saveSettings({...userSettings, colorScheme: s})}
                  >
                    {s === "light" ? "ライト" : s === "dark" ? "ダーク" : "自動"}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.settingsRow}>
              <label>フォントサイズ</label>
              <div className={styles.tabGroup}>
                {(["small", "medium", "large"] as const).map(f => (
                  <button 
                    key={f} 
                    className={`${styles.tabItem} ${userSettings.fontSize === f ? styles.active : ''}`}
                    onClick={() => saveSettings({...userSettings, fontSize: f})}
                  >
                    {f === "small" ? "小" : f === "medium" ? "中" : "大"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className={styles.settingsSection}>
            <h4><FaCalendarPlus style={{marginRight: '0.5rem'}} /> カレンダー連携</h4>
            <div className={styles.settingsRow}>
              <label>カレンダーID</label>
              <input 
                type="text" 
                value={userSettings.calendarId} 
                onChange={e => saveSettings({...userSettings, calendarId: e.target.value})}
                placeholder="primary"
                className={styles.settingsInput}
              />
            </div>
            <div className={styles.settingsRow}>
              <label>デフォルト通知 (分前)</label>
              <select 
                value={userSettings.defaultReminderMinutes} 
                onChange={e => saveSettings({...userSettings, defaultReminderMinutes: parseInt(e.target.value)})}
                className={styles.settingsSelect}
              >
                {[5, 10, 15, 30, 60].map(m => (
                  <option key={m} value={m}>{m}分前</option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.settingsSection}>
            <h4>通知設定</h4>
            <div className={styles.settingsRow}>
              <label>他メンバーの更新を通知</label>
              <div 
                className={`${styles.toggleSwitch} ${userSettings.enableNotifications ? styles.on : ''}`}
                onClick={() => saveSettings({...userSettings, enableNotifications: !userSettings.enableNotifications})}
              >
                <div className={styles.toggleHandle}></div>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.settingsFooter}>
          <button className="btn-primary" style={{width: '100%'}} onClick={onClose}>閉じる</button>
        </div>
      </div>
    </div>
  );
}

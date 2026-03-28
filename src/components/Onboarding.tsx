"use client";

import { FaGoogle } from "react-icons/fa";
import styles from "../app/page.module.css";

interface OnboardingProps {
  onLogin: () => void;
  isFirebaseConfigured: boolean;
  hasGmapsKey: boolean;
}

export default function Onboarding({ onLogin, isFirebaseConfigured, hasGmapsKey }: OnboardingProps) {
  return (
    <div className={`fade-in ${styles.centerContainer}`}>
      <div className={`glass ${styles.card}`}>
        <h1 className="gradient-text">Traveler</h1>
        <p className={styles.subtitle}>AI Travel Planner</p>
        <p className={styles.description}>
          あなたの希望やトレンドから、最適な旅行計画をご提案します。
          洗練されたインターフェースで、直感的にプランを作成しましょう。
        </p>
        <button className="btn-primary" onClick={onLogin}>
          <FaGoogle style={{ marginRight: "0.5rem" }} />
          Googleでログインして始める
        </button>
        {!isFirebaseConfigured && (
          <p style={{ marginTop: '1rem', fontSize: '0.8rem', color: 'var(--secondary)' }}>
            ※現在ローカル体験モード（クラウド保存オフ）で稼働中
          </p>
        )}
        {!hasGmapsKey && (
           <p style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
             ※Google Maps APIキーが未設定のため、マップ表示は簡易フォールバックになります。
           </p>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import styles from "../app/page.module.css";

interface ProjectCreateFormProps {
  onSubmit: (data: { name: string; destination: string; dates: string; members: string }) => void;
  onCancel: () => void;
}

export default function ProjectCreateForm({ onSubmit, onCancel }: ProjectCreateFormProps) {
  const [form, setForm] = useState({ name: "", destination: "", dates: "", members: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <div className={`fade-in ${styles.centerContainer}`}>
      <div className={`glass ${styles.formCard}`}>
        <h2>新しいプロジェクト</h2>
        <p className={styles.formSubtitle}>旅行の基本情報を入力してください</p>
        <form onSubmit={handleSubmit} className={styles.projectForm}>
          <div className={styles.formGroup}>
            <label>プロジェクト名（例：夏の北海道旅行）</label>
            <input required type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className={styles.formInput} />
          </div>
          <div className={styles.formGroup}>
            <label>行き先</label>
            <input required type="text" value={form.destination} onChange={e => setForm({...form, destination: e.target.value})} className={styles.formInput} />
          </div>
          <div className={styles.formGroup}>
            <label>日程（例：2026/8/10〜8/14）</label>
            <input required type="text" value={form.dates} onChange={e => setForm({...form, dates: e.target.value})} className={styles.formInput} />
          </div>
          <div className={styles.formGroup}>
            <label>参加人数 / メンバー</label>
            <input required type="text" value={form.members} onChange={e => setForm({...form, members: e.target.value})} className={styles.formInput} />
          </div>
          <div className={styles.formActions}>
            <button type="button" className="btn-secondary" onClick={onCancel}>キャンセル</button>
            <button type="submit" className="btn-primary">プロジェクトを作成</button>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import { FaArrowLeft, FaPlus, FaSuitcase } from "react-icons/fa";
import styles from "../app/page.module.css";
import { ProjectData } from "../types";

interface ProjectDashboardProps {
  projects: ProjectData[];
  onBack: () => void;
  onCreateNew: () => void;
  onSelectProject: (proj: ProjectData) => void;
}

export default function ProjectDashboard({ projects, onBack, onCreateNew, onSelectProject }: ProjectDashboardProps) {
  return (
    <div className={`fade-in ${styles.dashboardContainer}`}>
      <header className={`glass ${styles.dashboardHeader}`}>
        <button className={styles.iconButton} onClick={onBack}><FaArrowLeft /></button>
        <h2 style={{ marginLeft: "1rem", flex: 1 }}>Projects</h2>
        <button className="btn-primary" onClick={onCreateNew}>
          <FaPlus style={{ marginRight: "0.5rem" }} />新しいプロジェクト
        </button>
      </header>
      <div className={styles.dashboardContent}>
        {projects.length === 0 ? (
          <div className={styles.emptyState}>
            <FaSuitcase size={48} color="var(--border)" style={{ marginBottom: "1rem" }} />
            <h3>プロジェクトがありません</h3>
            <p>まだ旅行プロジェクトが作成されていません。新しいプロジェクトを作成して詳細な計画を始めましょう。</p>
          </div>
        ) : (
          <div className={styles.projectGrid}>
            {projects.map(proj => (
              <div key={proj.id} className={`glass ${styles.projectCard}`} onClick={() => onSelectProject(proj)}>
                <h4>{proj.name}</h4>
                <p className={styles.projectMeta}>{proj.destination} • {proj.dates}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

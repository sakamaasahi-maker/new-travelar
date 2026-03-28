" use client\;

import { FaBolt, FaMapMarkedAlt } from \react-icons/fa\;
import styles from \../app/page.module.css\;
import { ChatSession } from \../types\;

interface ModeSelectionProps {
 quickChats: ChatSession[];
 onSelectQuick: () => void;
 onSelectProject: () => void;
}

export default function ModeSelection({ quickChats, onSelectQuick, onSelectProject }: ModeSelectionProps) {
 return (
 <div className={ade-in }>
 <div className={styles.modeContainer}>
 <div style={{ display: \flex\, justifyContent: \space-between\, alignItems: \center\, marginBottom: \2rem\ }}>
 <h2 style={{ margin: 0 }}>プランニングモードを選択</h2>
 </div>
 <div className={styles.modeCards}>
 <div className={glass } onClick={onSelectQuick}>
 <div className={styles.iconWrapper}>
 <FaBolt size={32} />
 </div>
 <h3>Quick Mode</h3>
 <p>半日〜1日の気軽な遊び、食事の予定などをサクサク決めるチャットモード。</p>
 </div>
 <div className={styles.glass + " \ + styles.modeCard} onClick={onSelectProject}>
            <div className={styles.iconWrapper}>
              <FaMapMarkedAlt size={32} />
            </div>
            <h3>Project Mode</h3>
            <p>宿泊を伴う旅行や複数スポットを巡る詳細な計画をプロジェクトとして管理。</p>
          </div>
        </div>
      </div>
    </div>
  );
}
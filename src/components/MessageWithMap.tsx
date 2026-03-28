"use client";

import { GMAPS_KEY } from "../app/page"; // FIXME: 後で適切な定数ファイルへ移動

interface MessageWithMapProps {
  content: string;
}

export default function MessageWithMap({ content }: MessageWithMapProps) {
  const renderParts = () => {
    const parts = [];
    const regex = /\[(PLACE|ROUTE):\s*([^\]]+)\]/g;
    let lastIndex = 0;
    let match;

    const cleanContent = content.replace(/\[CALENDAR_EXPORT\]/g, "");

    while ((match = regex.exec(cleanContent)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: 'text', content: cleanContent.substring(lastIndex, match.index) });
      }

      const type = match[1];
      const data = match[2];

      if (type === 'PLACE') {
        const encoded = encodeURI(data);
        const mapUrl = GMAPS_KEY 
          ? `https://www.google.com/maps/embed/v1/place?key=${GMAPS_KEY}&q=${encoded}`
          : `https://maps.google.com/maps?q=${encoded}&hl=ja&z=14&output=embed`;
          
        parts.push({ type: 'place', content: data, url: mapUrl });
      } else if (type === 'ROUTE') {
        const stops = data.split('|').map(s => s.trim());
        if (stops.length >= 2) {
          const origin = encodeURI(stops[0]);
          const destination = encodeURI(stops[stops.length - 1]);
          const waypoints = stops.slice(1, -1).map(encodeURI).join('|');
          
          let mapUrl = '';
          if (GMAPS_KEY) {
             let url = `https://www.google.com/maps/embed/v1/directions?key=${GMAPS_KEY}&origin=${origin}&destination=${destination}`;
             if (waypoints) url += `&waypoints=${waypoints}`;
             mapUrl = url;
          } else {
             mapUrl = `https://maps.google.com/maps?q=${origin} to ${destination}&hl=ja&z=12&output=embed`;
          }

          parts.push({ type: 'route', content: data, stops: stops, url: mapUrl });
        }
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < cleanContent.length) {
      parts.push({ type: 'text', content: cleanContent.substring(lastIndex) });
    }

    return parts.map((part, i) => {
      if (part.type === 'text') {
        const textContent = part.content || '';
        const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
        const textElements = [];
        let tLastIndex = 0;
        let tMatch;
        
        while ((tMatch = imageRegex.exec(textContent)) !== null) {
          if (tMatch.index > tLastIndex) {
            textElements.push(<span key={`t-${i}-${tLastIndex}`}>{textContent.substring(tLastIndex, tMatch.index)}</span>);
          }
          textElements.push(
            <div key={`img-${i}-${tMatch.index}`} style={{ margin: '1rem 0', borderRadius: '8px', overflow: 'hidden' }}>
              <img src={tMatch[2]} alt={tMatch[1]} style={{ width: '100%', maxHeight: '300px', objectFit: 'cover' }} />
            </div>
          );
          tLastIndex = imageRegex.lastIndex;
        }
        if (tLastIndex < textContent.length) {
          textElements.push(<span key={`t-${i}-end`}>{textContent.substring(tLastIndex)}</span>);
        }
        
        return <span key={i} style={{ whiteSpace: 'pre-wrap' }}>{textElements}</span>;
      } else if (part.type === 'place') {
        const directUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURI(part.content)}`;
        return (
          <div key={i} style={{ margin: '1rem 0', padding: '0.5rem', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
             <p style={{ marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>📍 スポット: {part.content}</p>
             <iframe width="100%" height="250" style={{ border: 0, borderRadius: '4px' }} loading="lazy" allowFullScreen src={part.url}></iframe>
             <a href={directUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}>🗺️ Google Mapsで大きく開く</a>
          </div>
        )
      } else if (part.type === 'route') {
        const stops = part.stops || [];
        if (stops.length < 2) return null;
        const origin = encodeURI(stops[0]);
        const destination = encodeURI(stops[stops.length - 1]);
        const waypoints = stops.length > 2 ? stops.slice(1, -1).map(s => encodeURI(s)).join('|') : '';
        const directUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypoints ? `&waypoints=${waypoints}` : ''}`;
        return (
          <div key={i} style={{ margin: '1rem 0', padding: '0.5rem', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
             <p style={{ marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>🚗 行程マップ: {stops.join(' → ')}</p>
             <iframe width="100%" height="300" style={{ border: 0, borderRadius: '4px' }} loading="lazy" allowFullScreen src={part.url}></iframe>
             <a href={directUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}>🗺️ Google Mapsで大きく開く</a>
          </div>
        )
      }
      return null;
    });
  };

  return <div>{renderParts()}</div>;
}

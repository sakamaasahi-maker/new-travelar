import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) {
       return NextResponse.json({ error: "Gemini API key not configured on server" }, { status: 500 });
    }
    const genAI = new GoogleGenerativeAI(apiKey);
    const { messages, projectDates } = await req.json();

    const dateContext = projectDates ? `\n\n[旅行日程の前提: ${projectDates}]` : "";

    const systemPrompt = `あなたは旅行の行程表を解析するカレンダーアシスタントです。
以下の会話履歴から、決定された旅行プランのスケジュールを抽出し、JSON形式の配列で出力してください。
各イベントは必ず以下のキーを持つオブジェクトにしてください：
- title: イベントのタイトル (例: "東京タワー見学")
- description: 詳細やメモ
- location: 場所の名前
- start: 開始日時 (YYYY-MM-DDTHH:mm:00形式。年は今年、指定がなければ明日から開始と仮定)
- end: 終了日時 (YYYY-MM-DDTHH:mm:00形式)

出力は余計な解説を一切含まず、JSON配列のみを出力してください。
例:
[
  { "title": "出発", "description": "", "location": "東京駅", "start": "2024-05-01T09:00:00", "end": "2024-05-01T09:30:00" }
]
必ず純粋なJSON配列のみを返してください。コードブロックは不要です。`;

    const formattedMessages = messages.map((m: any) => ({
      role: m.role === 'ai' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    const model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      systemInstruction: systemPrompt + dateContext,
    });

    const result = await model.generateContent({
      contents: formattedMessages,
      generationConfig: {
        temperature: 0.1,
      }
    });
    
    const response = await result.response;
    let jsonStr = response.text() || "[]";
    // Markdownコードブロックの除去
    jsonStr = jsonStr.replace(/```json/g, "").replace(/```/g, "").trim();
    
    let events = [];
    try {
      events = JSON.parse(jsonStr);
    } catch (e) {
      console.error("Failed to parse JSON from AI", jsonStr);
      throw new Error("カレンダーデータの生成に失敗しました");
    }

    const gasUrl = process.env.NEXT_PUBLIC_GAS_WEBAPP_URL;
    if (!gasUrl) {
      // GASのURLが未設定の場合は、フロントエンドにエラーを返す
      return NextResponse.json({ error: "GAS_URL_NOT_CONFIGURED", events: events }, { status: 400 });
    }

    const gasResponse = await fetch(gasUrl, {
      method: "POST",
      // GAS Web Appsはtext/plainが無難（CORS対策のため）
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ events })
    });

    const gasResult = await gasResponse.json();
    return NextResponse.json(gasResult);

  } catch (error: any) {
    console.error("Calendar API Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

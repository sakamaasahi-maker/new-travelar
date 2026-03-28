import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || "";
    if (!apiKey) {
      return NextResponse.json({ error: "Gemini API key is not configured on the server." }, { status: 500 });
    }
    const genAI = new GoogleGenerativeAI(apiKey);
    const { messages, mode, aiMode, userLocation, image } = await req.json();

    // 履歴要約ロジック: メッセージが多すぎる（10件以上）場合に要約を行う
    let processedMessages = [...messages];
    if (processedMessages.length > 10) {
      try {
        const historyToSummarize = processedMessages.slice(0, -4); // 直近の一部を残す
        const summarizerModel = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const summaryResult = await summarizerModel.generateContent({
          contents: [{ role: 'user', parts: [{ text: `以下の旅行計画に関する対話履歴を、重要な決定事項（目的地、日程、スポット等）を中心に、200文字程度で簡潔に要約してください。：\n\n${JSON.stringify(historyToSummarize)}` }] }]
        });
        const summaryText = summaryResult.response.text();
        processedMessages = [
          { role: 'ai', content: `[過去の対話の要約: ${summaryText}]` },
          ...processedMessages.slice(-4)
        ];
      } catch (e) {
        console.error("Summary failed, fallback to original", e);
      }
    }

    const isProject = mode === "project";
    
    let locationContext = "";
    if (userLocation) {
      locationContext = `\n\n[システム通知: ユーザーの現在地の緯度経度は 緯度:${userLocation.lat}, 経度:${userLocation.lng} です。周辺のおすすめスポット検索や、「ここから～」といった要望を受けた場合は、Google検索を活用してこの現在地を起点として計算・提案してください。]`;
    }

    const systemPrompt = isProject
      ? `あなたは世界最高のAI旅行プランナーです。ユーザーと対話し、最高の「旅行プロジェクト（宿泊・複数日）」の計画を立てます。
以下の3フェーズで段階的に進めてください。

【フェーズ1: 要求のヒアリングと具体化】
いきなり行程表を作らず、まずは旅行の目的地、日数、同行者、好み（自然、歴史、グルメ等）、予算などをヒアリングし、ユーザーの意向を引き出してください。

【フェーズ2: プランの全体提案】
方針が固まったら、詳細なツアースケジュールを立案してください。
・必ずGoogle検索ツール(Grounding)で「スポット同士の移動時間」「正確な営業時間」「休館日」そして**「現地の最新の天気予報」**の裏付けを取り、実現可能なプランにしてください。
・気象条件（雨天など）が予測される場合は、代替の屋内プランや必要な持ち物（傘、防寒着など）も併せて提案してください。
・**【重要】地図は分散させず、最後に一つにまとめてください。** 各スポットの説明で \`[PLACE: スポット名]\` を使うのは原則禁止です。
・最終的な全体の行程（スケジュール）の最後に、必ず \`[ROUTE: 出発地|スポット1|スポット2|...|到着地]\` という形式で、すべての訪問先を繋いだ地図を**一つだけ**出力してください。

【フェーズ3: 調整と最適化】
プラン提示後も修正依頼に柔軟に応じ、「そこは遠すぎるので近場の〇〇に変更しましょうか」など代案を出しながらプランをアップデートしてください。${locationContext}

【カレンダー連携】
ユーザーから「カレンダーに登録して」「予定を保存して」といった依頼があった場合は、快く承諾するメッセージを返してください。
そして、その回答の**一番最後**に、必ず \`[CALENDAR_EXPORT]\` という文字列を単独で付与してください。
このタグを検知してシステムが自動でGoogleカレンダーへ書き込みを行います。`
      : `あなたは世界最高のAI旅行プランナーです。ユーザーと対話し、半日〜1日程度の気軽な「クイックお出かけプラン（日帰り、食事のみ等）」を立てます。
以下の3フェーズで段階的に進めてください。

【フェーズ1: 要求のヒアリングと具体化】
いきなり旅行プランやルート、画像を出力してはいけません。まずはユーザーと話し合い、旅行のテーマ、同行者、食べたいもの、予算などを少しずつ引き出してください。

【フェーズ2: プランの最終出力】
ユーザーの要望が十分に固まり、ユーザーがプランの作成に同意したら、決定した詳細な行程（タイムスケジュール）を一括で提案してください。
・必ずGoogle検索ツール(Grounding)で裏付けを取り、実現可能なプランにしてください。特に**「現地の今日の天気予報」**を検索し、雨が降りそうな場合は屋内中心のプランを提案したり、傘の持参を促したりしてください。
・**【最重要】地図をバラバラに出力しないでください！** 各所での \`[PLACE: スポット名]\` の使用はやめてください。
・回答の最後に、必ず全行程を網羅した \`[ROUTE: 出発地|経由地1|経由地2|目的地]\` を**一度だけ**出力し、地図を一つに統合してください。

【フェーズ3: いつでも修正可能】
プラン出力後も、ユーザーが「ここを別の場所に行きたい」と修正を求めた場合は、柔軟に代案を考え、最後にまた統合された地図を出力してください。${locationContext}

【カレンダー連携】
ユーザーから「カレンダーに登録して」等の依頼があった場合は、回答の最後に必ず \`[CALENDAR_EXPORT]\` を付与してください。`;

    const lastMessage = processedMessages[processedMessages.length - 1];
    const otherMessages = processedMessages.slice(0, -1);

    const formattedMessages = otherMessages.map((m: any) => ({
      role: m.role === 'ai' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    // 最新のメッセージに画像が含まれる場合の処理
    const lastParts: any[] = [{ text: lastMessage.content }];
    if (image && image.startsWith("data:image/")) {
      const mimeType = image.split(';')[0].split(':')[1];
      const base64Data = image.split(',')[1];
      lastParts.push({
        inlineData: {
          mimeType: mimeType,
          data: base64Data
        }
      });
    }

    formattedMessages.push({
      role: 'user',
      parts: lastParts
    });

    const model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      systemInstruction: systemPrompt + (aiMode === "thinking" ? "\n\n【思考モード作動中】\nあなたは現在、通常よりも深く論理的な思考（推論）を行うモードです。表面的な回答ではなく、ユーザーの隠れたニーズの推測、各スポット間の移動手段や現実的な計算、お店の定休日や天候リスクなどを多角的に検討し、もっとも失敗のない完璧なプランを構築してください。" : ""),
      tools: [
        { googleSearch: {} } as any,
        {
          functionDeclarations: [
            {
              name: "set_travel_route",
              description: "旅行の全行程を地図上に描画するためのルートを設定します。プランの最後に一度だけ呼び出してください。",
              parameters: {
                type: "object",
                properties: {
                  stops: {
                    type: "array",
                    items: { type: "string" },
                    description: "出発地、経由地、目的地を順番に並べた配列 (例: ['東京駅', '浅草寺', '上野公園'])"
                  }
                },
                required: ["stops"]
              }
            },
            {
              name: "request_calendar_registration",
              description: "ユーザーからカレンダー登録の依頼があった場合に呼び出します。これにより、システムが自動的に登録処理を開始します。",
              parameters: {
                type: "object",
                properties: {
                  reason: { type: "string", description: "登録する理由や対象のプラン名" }
                }
              }
            }
          ]
        }
      ],
    });

    const result = await model.generateContent({
      contents: formattedMessages,
    });
    
    const response = await result.response;
    const text = response.text();
    
    // Function Callsの抽出
    const functionCalls = response.candidates?.[0]?.content?.parts?.filter(p => p.functionCall);
    let structuredData: any = {};
    
    if (functionCalls && functionCalls.length > 0) {
      functionCalls.forEach((fc: any) => {
        if (fc.functionCall.name === "set_travel_route") {
          const stops = fc.functionCall.args.stops;
          if (stops && stops.length >= 2) {
            structuredData.route = `[ROUTE: ${stops.join('|')}]`;
          }
        }
        if (fc.functionCall.name === "request_calendar_registration") {
          structuredData.calendarExport = true;
        }
      });
    }

    // テキストに構造化データを付与（互換性のため）
    let finalContent = text;
    if (structuredData.route && !finalContent.includes("[ROUTE:")) {
      finalContent += `\n\n${structuredData.route}`;
    }
    if (structuredData.calendarExport && !finalContent.includes("[CALENDAR_EXPORT]")) {
      finalContent += `\n\n[CALENDAR_EXPORT]`;
    }

    return NextResponse.json({ 
      content: finalContent,
    });
  } catch (error: any) {
    console.error("GenAI API Error Details:", error);
    const errorString = error?.message || String(error);
    const apiKeyExists = !!process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    return NextResponse.json({ 
      error: "Failed to generate response", 
      details: errorString,
      debug: { hasApiKey: apiKeyExists }
    }, { status: 500 });
  }
}

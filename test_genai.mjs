import { GoogleGenAI } from '@google/genai';
const ai = new GoogleGenAI({ apiKey: "AIzaSyD8xhmkzop6V6p8ByisVs3JJnzT1Fh_cj0" });
async function test() {
  try {
    const resp = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-preview',
      contents: 'hello',
      config: { thinkingConfig: { thinkingBudgetTokens: 1024 } }
    });
    console.log("SUCCESS");
  } catch (e) {
    console.error("ERROR", e.message);
  }
}
test();

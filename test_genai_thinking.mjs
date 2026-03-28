import { GoogleGenAI } from '@google/genai';
const ai = new GoogleGenAI({ apiKey: "AIzaSyD8xhmkzop6V6p8ByisVs3JJnzT1Fh_cj0" });
async function test() {
  try {
    const resp = await ai.models.generateContent({
      model: 'gemini-2.0-flash-thinking-exp',
      contents: 'hello',
    });
    console.log("SUCCESS THINKING MODEL:", resp.text);
  } catch (e) {
    console.error("ERROR", e.message);
  }
}
test();

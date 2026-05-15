import express from "express";
import path from "path";
import cors from "cors";
import axios from "axios";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const PORT = process.env.PORT || 3000;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use(cors());

  // API Route for Chat
  app.post("/api/chat", async (req, res) => {
    try {
      const { messages } = req.body;

      if (!OPENROUTER_API_KEY) {
        return res.status(500).json({ error: "OpenRouter API Key is missing in server environment." });
      }

      // Load prompt from environment or use a default one
      const systemPrompt = process.env.SYSTEM_PROMPT || "أنت مساعد طالب ذكي للكلية التطبيقية. وظيفتك هي مساعدة الطلاب في استفساراتهم الأكاديمية والتقنية بأسلوب ودود وواضح. رد دائماً باللغة العربية. اجعل إجاباتك مختصرة ومناسبة للنطق الصوتي (تجنب الرموز المعقدة أو التنسيقات التي يصعب قراءتها صوتياً).";

      const systemMessage = {
        role: "system",
        content: systemPrompt
      };

      const response = await axios.post(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          model: "google/gemini-2.0-flash-lite-preview-02-05:free", // Free model example
          messages: [systemMessage, ...messages],
        },
        {
          headers: {
            "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
            "HTTP-Referer": "https://ais-build.app", // Optional for OpenRouter
            "X-Title": "Student Assistant Voice AI",
            "Content-Type": "application/json",
          },
        }
      );

      const aiReply = response.data.choices[0].message.content;
      res.json({ reply: aiReply });
    } catch (error: any) {
      const errorDetail = error.response?.data?.error?.message || error.message;
      console.error("OpenRouter Error:", errorDetail);
      res.status(500).json({ error: `OpenRouter Error: ${errorDetail}` });
    }
  });

  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini client with proper telemetry header
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("WARNING: GEMINI_API_KEY is not defined in environment variables. AI operations will fail.");
  }
  return new GoogleGenAI({
    apiKey: apiKey || "MOCK_KEY",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

const ai = getGeminiClient();

// API endpoint to analyze and organize files using Gemini AI
app.post("/api/organize", async (req, res) => {
  try {
    const { files } = req.body;
    if (!files || !Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: "No files provided for organization." });
    }

    // Format the list of files to send to Gemini
    const fileListForPrompt = files.map(f => `- Nome: "${f.name}", ID: "${f.id}", MimeType: "${f.mimeType}"`).join("\n");

    const prompt = `Analise a seguinte lista de arquivos do Google Drive de um usuário e sugira uma estrutura de pastas organizada e intuitiva para movê-los.
Você deve agrupar os arquivos por tópicos, projetos ou tipos lógicos comuns (por exemplo: "Imagens & Design", "Finanças & Recibos", "Documentos de Texto", "Aulas & Estudo", "Projetos de Código", etc.).

Evite sugerir pastas genéricas demais como apenas "Documentos" se os nomes dos arquivos indicarem um contexto mais rico (como faturas, orçamentos, códigos, fotos de viagens, etc.). Explicite as razões em português de maneira amigável e direta.

Arquivos do Drive:
${fileListForPrompt}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Você é um organizador profissional de arquivos digitais inteligente e prestativo. Classifique os arquivos em categorias semânticas inteligentes de acordo com seus títulos e extensões. Retorne estritamente o formato JSON estruturado com recomendações individuais. Todas as razões e nomes de pastas propostas devem estar em português do Brasil.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["recommendations"],
          properties: {
            recommendations: {
              type: Type.ARRAY,
              description: "Lista de recomendações de organização para cada arquivo fornecido.",
              items: {
                type: Type.OBJECT,
                required: ["fileId", "fileName", "recommendedFolder", "categoryType", "reason"],
                properties: {
                  fileId: {
                    type: Type.STRING,
                    description: "O ID original do arquivo."
                  },
                  fileName: {
                    type: Type.STRING,
                    description: "O nome correspondente do arquivo analisado."
                  },
                  recommendedFolder: {
                    type: Type.STRING,
                    description: "Nome proposto para a pasta corporativa ou de refúgio onde o arquivo deve ficar (evite genéricos se possível)."
                  },
                  categoryType: {
                    type: Type.STRING,
                    description: "Breve rótulo de tipo lógico (Ex: Imagens, Finanças, Pessoal, Documentos, Trabalho)."
                  },
                  reason: {
                    type: Type.STRING,
                    description: "Uma explicação concisa em português do porquearquivo pertencer a essa pasta ou categoria."
                  }
                }
              }
            }
          }
        }
      }
    });

    const responseText = response.text || "{}";
    const recommendationsData = JSON.parse(responseText.trim());

    res.json(recommendationsData);
  } catch (error: any) {
    console.error("Gemini AI organize error:", error);
    res.status(500).json({ error: "Erro interno ao processar a organização automática dos arquivos: " + error.message });
  }
});

// Endpoint that gets dynamic configuration values for OAuth
app.get("/api/config", (req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || "1059515230402-ere6hiio43pr4me0dr2ordd3o3ivaa4m.apps.googleusercontent.com",
    appUrl: process.env.APP_URL || ""
  });
});

// Configure Vite or Serve static built assets
const setupServer = async () => {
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
    console.log(`Google Drive Manager backend executing on port ${PORT}`);
  });
};

setupServer();

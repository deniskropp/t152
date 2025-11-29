import { GoogleGenAI, Type, Schema } from "@google/genai";
import { MODEL_NAME, AGENT_PROMPTS } from "../constants";
import { AgentRole, Plan } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

export const generatePlan = async (goal: string): Promise<Plan> => {
  if (!apiKey) throw new Error("API Key missing.");

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      goal: { type: Type.STRING },
      reasoning: { type: Type.STRING },
      tasks: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            description: { type: Type.STRING },
            role: { type: Type.STRING }, // Validated against AgentRole enum in runtime if needed
            dependencies: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["id", "description", "role"]
        }
      }
    },
    required: ["goal", "tasks"]
  };

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `User Goal: ${goal}`,
    config: {
      systemInstruction: AGENT_PROMPTS[AgentRole.ORCHESTRATOR],
      responseMimeType: "application/json",
      responseSchema: schema,
      temperature: 0.1,
    }
  });

  const text = response.text;
  if (!text) throw new Error("Orchestrator failed to generate plan.");
  return JSON.parse(text) as Plan;
};

export const executeAgentTask = async (
  role: AgentRole, 
  taskDescription: string, 
  context: string
): Promise<string> => {
  if (!apiKey) throw new Error("API Key missing.");

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `
CONTEXT (Previous outputs):
${context}

---
CURRENT TASK:
${taskDescription}
`,
    config: {
      systemInstruction: AGENT_PROMPTS[role],
      temperature: 0.7,
    }
  });

  return response.text || "(No output)";
};

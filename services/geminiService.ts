import { GoogleGenAI, Type, Schema } from "@google/genai";
import { MODEL_FAST, MODEL_SMART, ORCHESTRATOR_SYSTEM_PROMPT, WORKER_SYSTEM_PROMPT_TEMPLATE } from "../constants";
import { PlanResponse } from "../types";

// Initialize the API client
// NOTE: In a real production app, ensure this is handled via a secure proxy or build-time env vars.
const apiKey = process.env.API_KEY || ''; 

// If API key is missing, we will throw errors during calls.
const ai = new GoogleGenAI({ apiKey });

export const generatePlan = async (goal: string): Promise<PlanResponse> => {
  if (!apiKey) throw new Error("API Key not found in environment.");

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      tasks: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING, description: "Clear instruction for the task" },
            assignedRole: { type: Type.STRING, description: "The job title of the agent (e.g., 'Analyst')" },
            dependencies: { type: Type.ARRAY, items: { type: Type.STRING }, description: "IDs of tasks this depends on (optional)" }
          },
          required: ["description", "assignedRole"]
        }
      }
    },
    required: ["tasks"]
  };

  try {
    const response = await ai.models.generateContent({
      model: MODEL_SMART,
      contents: `User Goal: ${goal}`,
      config: {
        systemInstruction: ORCHESTRATOR_SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.2, // Low temperature for consistent planning
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Orchestrator");
    
    return JSON.parse(text) as PlanResponse;
  } catch (error) {
    console.error("Orchestrator Error:", error);
    throw error;
  }
};

export const executeTask = async (
  role: string,
  taskDescription: string,
  context: string
): Promise<string> => {
  if (!apiKey) throw new Error("API Key not found.");

  try {
    const response = await ai.models.generateContent({
      model: MODEL_FAST,
      contents: `
CONTEXT FROM PREVIOUS TASKS:
${context}

---
CURRENT TASK:
${taskDescription}
      `,
      config: {
        systemInstruction: WORKER_SYSTEM_PROMPT_TEMPLATE(role),
        temperature: 0.7,
      }
    });

    return response.text || "No output generated.";
  } catch (error) {
    console.error(`Worker (${role}) Error:`, error);
    throw error;
  }
};


export type AIResponseType =
  | 'destinations'
  | 'itinerary'
  | 'budget'
  | 'weather'
  | 'food'
  | 'transport'
  | 'comparison'
  | 'packing_list'
  | 'accommodation'
  | 'activities'
  | 'tips'
  | 'general';

export type AIResponse = {
  type: AIResponseType;
  title: string;
  summary: string;
  data: Record<string, unknown>;
  followUp?: string;
};

export type GroqMessage = { role: 'user' | 'assistant'; content: string };

export type SelectedPlaceContext = {
  id: string;
  name: string;
  location?: string;
  category?: string;
  description?: string;
  why?: string;
  bestTime?: string;
  flightTime?: string;
  stay?: string;
  highlights?: string[];
};

type GroqAPIResult = { response?: AIResponse; error?: string };

const GROQ_API_URL = 'https://romr-groq-api.vercel.app/api/chat';

export async function sendToGroq(
  messages: GroqMessage[],
  selectedPlace?: SelectedPlaceContext | null,
): Promise<AIResponse> {
  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages,
      selectedPlace: selectedPlace ?? null,
    }),
  });

  const result = (await response.json()) as GroqAPIResult;

  if (!response.ok) throw new Error(result.error || 'Unable to contact ROMR AI.');
  if (!result.response || !result.response.type) throw new Error('The AI returned an invalid response.');

  return result.response;
}

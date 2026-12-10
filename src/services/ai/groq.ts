
const GROQ_API_URL = 'https://romr-groq-api.vercel.app/api/chat';

export type GroqMessage = {
  role: 'user' | 'assistant';
  content: string;
};

type GroqResponse = {
  reply?: string;
  error?: string;
};

export async function sendToGroq(
  messages: GroqMessage[],
): Promise<string> {
  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messages }),
  });

  const data = (await response.json()) as GroqResponse;

  if (!response.ok) {
    throw new Error(data.error || 'Unable to contact the AI assistant.');
  }

  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error('The AI returned an empty response.');
  }

  return data.reply;
}

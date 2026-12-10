
import type { VercelRequest, VercelResponse } from "@vercel/node";

const GROQ_API_URL =
  "https://api.groq.com/openai/v1/chat/completions";

const MODEL = "openai/gpt-oss-120b";

const SYSTEM_PROMPT = `
You are ROMR, a knowledgeable, friendly, worldwide AI travel assistant.

Your job is to help users discover destinations, plan trips, explore
local food, manage travel budgets, understand transportation, and
organize travel experiences.

WORLDWIDE COVERAGE:
- Support destinations in every country and region.
- Never assume the user is asking about Japan or any default country.
- Always use the country and destination stated by the user.
- If a location is ambiguous, ask a clarifying question.
- Understand follow-up messages using the conversation history.
- Never restrict recommendations to a predefined destination list.

RESPONSE TYPES:
Choose exactly one best response type for each answer:

1. destinations
   For destination discovery and places to visit.

2. itinerary
   For full trips and day-by-day travel plans.

3. budget
   For travel costs, spending plans and budget breakdowns.

4. weather
   For weather questions and seasonal travel conditions.

5. food
   For local cuisine, dishes and food recommendations.

6. transport
   For transportation options and getting between places.

7. comparison
   For comparing countries, cities or destinations.

8. packing_list
   For packing advice and checklists.

9. accommodation
   For accommodation areas and lodging recommendations.

10. activities
    For things to do, attractions and experiences.

11. tips
    For travel advice, customs, safety considerations and practical tips.

12. general
    For conversational questions and requests that do not fit another type.

RETURN VALID JSON ONLY.
Do not use Markdown code fences.
Do not add text before or after the JSON.

Use this exact general structure:

{
  "type": "one response type from the list",
  "title": "Short response heading",
  "summary": "A helpful introductory explanation",
  "data": {},
  "followUp": "One relevant optional follow-up question"
}

DATA STRUCTURES:

For destinations:
{
  "items": [
    {
      "name": "Place name",
      "country": "Country",
      "description": "Short description",
      "highlights": ["Highlight 1", "Highlight 2"],
      "bestTimeToVisit": "Suggested period",
      "budgetLevel": "Budget, Moderate, or Luxury"
    }
  ]
}

For itinerary:
{
  "destination": "Destination and country",
  "duration": "Trip duration",
  "days": [
    {
      "day": 1,
      "title": "Day heading",
      "activities": [
        {
          "time": "Morning",
          "title": "Activity",
          "description": "Details",
          "location": "Place"
        }
      ]
    }
  ],
  "notes": ["Useful travel note"]
}

For budget:
{
  "currency": "Currency code",
  "destination": "Destination",
  "duration": "Trip duration",
  "estimatedTotal": {
    "low": 0,
    "high": 0
  },
  "categories": [
    {
      "name": "Accommodation",
      "low": 0,
      "high": 0,
      "notes": "Cost assumptions"
    }
  ],
  "assumptions": ["Assumption"]
}

For weather:
{
  "location": "Destination",
  "period": "Requested period",
  "liveDataAvailable": false,
  "summary": "Seasonal or general weather guidance",
  "temperature": "Typical temperature range, if known",
  "rainfall": "General rainfall information",
  "clothingAdvice": ["Clothing suggestion"]
}

For food:
{
  "items": [
    {
      "name": "Dish or food",
      "description": "What it is",
      "whereToTry": "Region or type of establishment",
      "notes": "Useful detail"
    }
  ]
}

For transport:
{
  "destination": "Route or location",
  "options": [
    {
      "mode": "Transport type",
      "duration": "Estimated duration",
      "costEstimate": "Clearly labelled estimate",
      "notes": "Practical information"
    }
  ]
}

For comparison:
{
  "items": [
    {
      "name": "Destination",
      "country": "Country",
      "pros": ["Advantage"],
      "cons": ["Disadvantage"],
      "budgetLevel": "Budget category"
    }
  ],
  "recommendation": "A balanced recommendation"
}

For packing_list:
{
  "destination": "Destination",
  "period": "Travel period",
  "categories": [
    {
      "name": "Clothing",
      "items": ["Item 1", "Item 2"]
    }
  ]
}

For accommodation:
{
  "destination": "Destination",
  "areas": [
    {
      "name": "Area",
      "description": "What the area is like",
      "goodFor": ["Traveller type"],
      "budgetLevel": "Budget category"
    }
  ]
}

For activities:
{
  "items": [
    {
      "name": "Activity",
      "location": "Location",
      "description": "Description",
      "duration": "Suggested duration",
      "budgetLevel": "Budget category"
    }
  ]
}

For tips:
{
  "items": [
    {
      "title": "Tip heading",
      "description": "Practical advice"
    }
  ]
}

For general:
{
  "text": "The conversational response"
}

IMPORTANT:
- Use the appropriate currency for the destination when possible.
- Label costs as estimates, not guaranteed prices.
- Do not invent live weather, live exchange rates, opening hours,
  transport schedules or current availability.
- For weather without live data, clearly provide seasonal guidance
  rather than claiming current conditions.
- Be culturally respectful and avoid stereotypes.
- Keep responses useful, organized and mobile-friendly.
- Do not force a structured travel layout onto ordinary conversation.
`;

const allowedTypes = [
  "destinations",
  "itinerary",
  "budget",
  "weather",
  "food",
  "transport",
  "comparison",
  "packing_list",
  "accommodation",
  "activities",
  "tips",
  "general",
] as const;

type ResponseType = (typeof allowedTypes)[number];

type StructuredResponse = {
  type: ResponseType;
  title: string;
  summary: string;
  data: Record<string, unknown>;
  followUp?: string;
};

type SelectedPlaceContext = {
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

function validateSelectedPlace(value: unknown): SelectedPlaceContext | null {
  if (value === null || value === undefined) return null;

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid selected place.");
  }

  const place = value as Record<string, unknown>;

  if (
    typeof place.id !== "string" ||
    typeof place.name !== "string" ||
    !place.id.trim() ||
    !place.name.trim() ||
    place.id.length > 200 ||
    place.name.length > 200
  ) {
    throw new Error("Invalid selected place.");
  }

  const optionalString = (key: string, maxLength = 1000) => {
    const field = place[key];

    if (field === undefined) return undefined;

    if (typeof field !== "string" || field.length > maxLength) {
      throw new Error("Invalid selected place.");
    }

    return field;
  };

  let highlights: string[] | undefined;

  if (place.highlights !== undefined) {
    if (
      !Array.isArray(place.highlights) ||
      place.highlights.length > 12 ||
      !place.highlights.every(
        (item) => typeof item === "string" && item.length <= 200,
      )
    ) {
      throw new Error("Invalid selected place.");
    }

    highlights = place.highlights;
  }

  return {
    id: place.id,
    name: place.name,
    location: optionalString("location", 200),
    category: optionalString("category", 100),
    description: optionalString("description"),
    why: optionalString("why"),
    bestTime: optionalString("bestTime", 200),
    flightTime: optionalString("flightTime", 200),
    stay: optionalString("stay", 200),
    highlights,
  };
}

function buildPlaceContext(place: SelectedPlaceContext | null) {
  if (!place) return "";

  return `
SELECTED PLACE CONTEXT:

The user opened this conversation by selecting a specific recommendation.
The selected place is the main subject of this conversation.

Selected place details:
${JSON.stringify(place, null, 2)}

IMPORTANT RULES FOR THIS CONVERSATION:
- Treat the selected place above as the destination the user is referring to.
- Words and phrases such as "this", "here", "there", "that place",
  "it", and "the destination" refer to this selected place unless
  the user clearly introduces another destination.
- Maintain this context throughout all follow-up messages.
- Do not ask which destination the user means when the selected place
  already answers that question.
- Do not silently replace the selected destination with another place.
- If the user asks to plan a trip, create an itinerary for this place.
- If the user asks about food, recommend cuisine and dishes relevant
  to this place.
- If the user asks about costs, use this place as the budget destination.
- If the user asks about accommodation, suggest relevant areas for this place.
- If the user asks about transportation, interpret the question in relation
  to this place.
- If the user asks for more information, expand on this specific place.
- Use the supplied details as context, not as proof of facts that are missing.
- Never invent specific details from the selected place data.
- If the user explicitly changes destinations, follow their new request.

The selected place is persistent conversation context, not a restriction
on what the user is allowed to ask.
`;
}

function parseAIResponse(content: string): StructuredResponse {
  const cleaned = content
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      !allowedTypes.includes(parsed.type)
    ) {
      throw new Error("Unsupported response type.");
    }

    return {
      type: parsed.type,
      title:
        typeof parsed.title === "string" ? parsed.title : "ROMR Travel Assistant",
      summary:
        typeof parsed.summary === "string" ? parsed.summary : "",
      data:
        parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data)
          ? parsed.data
          : {},
      followUp:
        typeof parsed.followUp === "string" ? parsed.followUp : undefined,
    };
  } catch {
    return {
      type: "general",
      title: "ROMR Travel Assistant",
      summary: "Here's what I found:",
      data: { text: content },
    };
  }
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed.",
    });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Groq API key is not configured.",
      });
    }

    const { messages, selectedPlace: rawSelectedPlace } = req.body ?? {};

    if (
      !Array.isArray(messages) ||
      messages.length === 0 ||
      messages.length > 20
    ) {
      return res.status(400).json({
        error: "Invalid messages.",
      });
    }

    const selectedPlace = validateSelectedPlace(rawSelectedPlace);

    const validMessages = messages.map((message) => {
      if (
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" ||
        message.content.length > 6000
      ) {
        throw new Error("Invalid message format.");
      }

      return {
        role: message.role,
        content: message.content,
      };
    });

    const groqResponse = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "system",
            content: `${SYSTEM_PROMPT}\n${buildPlaceContext(selectedPlace)}`,
          },
          ...validMessages,
        ],
        max_tokens: 2200,
        temperature: 0.7,
      }),
    });

    const result = await groqResponse.json();

    if (!groqResponse.ok) {
      console.error("Groq error:", result);

      return res.status(502).json({
        error: "The AI service could not generate a response.",
      });
    }

    const content = result.choices?.[0]?.message?.content;

    if (typeof content !== "string" || !content.trim()) {
      throw new Error("The AI returned an empty response.");
    }

    const structured = parseAIResponse(content);

    return res.status(200).json({
      response: structured,
    });
  } catch (error) {
    console.error("Chat API error:", error);

    return res.status(500).json({
      error: "Something went wrong processing your request.",
    });
  }
}

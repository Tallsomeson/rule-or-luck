export type InvokeLLMOptions = {
  system: string;
  user: string;
  /** Structured-output schema; mapped to the gateway's response_format.json_schema. */
  response_json_schema: { name: string; schema: Record<string, unknown> };
};

/**
 * Call the Lovable AI gateway and return the parsed JSON object.
 * Server only: reads LOVABLE_API_KEY from the server environment.
 */
export async function invokeLLM(options: InvokeLLMOptions): Promise<unknown> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");

  const model = process.env["LOVABLE_AI_MODEL"] ?? "google/gemini-2.5-flash";

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: "system", content: options.system },
        { role: "user", content: options.user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: options.response_json_schema.name,
          strict: true,
          schema: options.response_json_schema.schema,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`AI gateway responded with ${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("AI gateway returned no content");
  return JSON.parse(content);
}

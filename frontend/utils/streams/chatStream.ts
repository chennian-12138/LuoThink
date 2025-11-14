import endent from 'endent';
import {
  createParser,
  ParsedEvent,
  ReconnectInterval
} from 'eventsource-parser';
import { getMoonshotModel } from './moonshotConfig';

const createPrompt = (inputMessage: string) => {
  const data = (inputMessage: string) => {
    return endent`
      你是络思LuoThink旗下的API，专注于生命科学与药学研究。
      ${inputMessage}
    `;
  };

  if (inputMessage) {
    return data(inputMessage);
  }
};

export async function OpenAIStream(
  inputMessage: string,
  model: string,
  key: string | undefined,
  messageHistory?: Array<{role: string; content: string}>
) {
  const prompt = createPrompt(inputMessage);

  const system = { role: 'system', content: prompt };

  // 将OpenAI模型映射到Kimi模型
  const moonshotModel = getMoonshotModel(model);
  
  // 构建消息数组
  const messages = messageHistory && messageHistory.length > 0 
    ? [...messageHistory, { role: 'user', content: inputMessage }]
    : [system, { role: 'user', content: inputMessage }];
  
  const res = await fetch(`https://api.moonshot.cn/v1/chat/completions`, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key || process.env.NEXT_PUBLIC_MOONSHOT_API_KEY}`
    },
    method: 'POST',
    body: JSON.stringify({
      model: moonshotModel,
      messages: messages,
      temperature: 0.7,
      stream: true
    })
  });

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  if (res.status !== 200) {
    const statusText = res.statusText;
    const result = await res.body?.getReader().read();
    throw new Error(
      `Kimi API returned an error: ${
        decoder.decode(result?.value) || statusText
      }`
    );
  }

  const stream = new ReadableStream({
    async start(controller) {
      const onParse = (event: ParsedEvent | ReconnectInterval) => {
        if (event.type === 'event') {
          const data = event.data;

          if (data === '[DONE]') {
            controller.close();
            return;
          }

          try {
            const json = JSON.parse(data);
            const text = json.choices[0].delta.content;
            const queue = encoder.encode(text);
            controller.enqueue(queue);
          } catch (e) {
            controller.error(e);
          }
        }
      };

      const parser = createParser(onParse);

      for await (const chunk of res.body as any) {
        parser.feed(decoder.decode(chunk));
      }
    }
  });

  return stream;
}

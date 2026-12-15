import Groq from 'groq-sdk';
import { config } from 'dotenv';

config(); 

async function testKey(keyName: string, apiKey: string) {
  console.log(`\n========== Testing ${keyName} ==========`);
  
  const groq = new Groq({ 
    apiKey,
    maxRetries: 0,
    timeout: 15000,
  });
  
  try {
    const response = await groq.chat.completions.create({
      model: '-', 
      messages: [{ role: 'user', content: 'Say hi' }],
      max_tokens: 5,
    });
    
    console.log('- Status: 200 OK');
    console.log('Response:', response.choices[0]?.message?.content);
    console.log('Usage:', JSON.stringify(response.usage, null, 2));
    
  } catch (error: any) {
    console.error('- Error:', error.message);
    console.error('Status:', error.status || error.code);
  }
}

async function main() {
  const key1 = process.env.AI_API_KEY!;
  const key2 = process.env.GROQ_VISION_MODEL!;
  
  await testKey('AI_API_KEY (first key)', key1);
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  await testKey('GROQ_VISION_MODEL (second key)', key2);
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  await testKey('AI_API_KEY (first key again)', key1);
}

main();

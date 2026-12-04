import { mkdirSync, writeFileSync } from 'node:fs';
import { renderChat, sampleMessages } from '../tests/fixtures/sample-chat';

mkdirSync('chats', { recursive: true });
writeFileSync('chats/sample-ysa.txt', renderChat(sampleMessages(), 'ios'));
console.log('Wrote chats/sample-ysa.txt (made-up YSA members, for testing)');

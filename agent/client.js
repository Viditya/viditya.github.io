'use strict';
const history = [];
const form = document.querySelector('#chat');
const question = document.querySelector('#question');
const send = document.querySelector('#send');
const status = document.querySelector('#status');
const conversation = document.querySelector('#conversation');
let pending = false;
let configured = false;

function appendMessage(author, text, sources = []) {
  const block = document.createElement('section');
  block.className = 'message';
  const heading = document.createElement('h2');
  heading.textContent = author;
  const body = document.createElement('p');
  body.textContent = text;
  block.append(heading, body);
  if (sources.length) {
    const list = document.createElement('ul');
    for (const source of sources) {
      const link = document.createElement('a');
      const url = new URL(source.url);
      if (url.protocol !== 'https:') continue;
      link.href = url.href;
      link.textContent = source.title;
      const item = document.createElement('li');
      item.append(link);
      list.append(item);
    }
    block.append(list);
  }
  conversation.append(block);
}

async function checkHealth() {
  try {
    const response = await fetch('health', {signal: AbortSignal.timeout(8000)});
    const data = await response.json();
    configured = response.ok && data.configured === true;
  } catch {
    configured = false;
  }
  status.textContent = configured ? 'Ready for your question.' :
    'The assistant is awaiting its hosted model connection. You can read the case study or prepare a brief using the links below.';
  send.disabled = !configured;
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (pending || !configured || !question.value.trim()) return;
  const text = question.value.trim();
  const messages = [...history.slice(-10), {role: 'user', content: text}];
  if (messages.reduce((sum, message) => sum + message.content.length, 0) > 10000) {
    status.textContent = 'This conversation is long. Download it and clear the conversation to start a new question.';
    return;
  }
  pending = true;
  send.disabled = true;
  document.querySelector('#reset').disabled = true;
  status.textContent = 'Working through your question…';
  try {
    const response = await fetch('chat', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({messages}),
      signal: AbortSignal.timeout(40000)
    });
    if (!response.ok) throw new Error(response.status === 429 ?
      'The assistant has reached its request allowance. Please try later.' :
      'The assistant could not complete this request. Your question is still here to retry.');
    const data = await response.json();
    if (typeof data.answer !== 'string' || !Array.isArray(data.sources)) throw new Error('The assistant returned an unreadable answer. Please retry.');
    appendMessage('You', text);
    const answer = data.next_question ? data.answer + '\n\n' + data.next_question : data.answer;
    appendMessage('Assistant', answer, data.sources);
    history.push({role: 'user', content: text}, {role: 'assistant', content: answer});
    question.value = '';
    status.textContent = 'You can ask a follow-up question.';
  } catch (error) {
    status.textContent = error.name === 'TimeoutError' ?
      'The response timed out. Your question is still here. A retry uses another request.' : error.message;
  } finally {
    pending = false;
    send.disabled = !configured;
    document.querySelector('#reset').disabled = false;
    question.focus();
  }
});
document.querySelector('#reset').addEventListener('click', () => {
  if (pending) return;
  history.length = 0;
  conversation.replaceChildren();
  question.value = '';
  checkHealth();
});
document.querySelector('#download').addEventListener('click', () => {
  const text = history.map(message => message.role + '\n' + message.content).join('\n\n');
  const url = URL.createObjectURL(new Blob([text], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'engineering-conversation.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
checkHealth();

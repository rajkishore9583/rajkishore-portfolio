import { vercelApiHandler } from './_assistantHandler.js';

export default async function handler(req, res) {
  return vercelApiHandler(req, res);
}

import { createApp } from './app';

const port = Number(process.env.PORT) || 4000;

createApp().listen(port, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${port}`);
});
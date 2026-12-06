import app from './src/index';

/* هذه النقطة تُستخدم من قبل فيرسيل كدالة Serverless (via @vercel/node) */
export default app;

/* عند التشغيل محلياً عبر `node dist/index.js` أو tsx، يشغل الخادم على PORT */
if (process.env.VERCEL !== '1' && typeof window === 'undefined') {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`[Villa API] listening on http://localhost:${PORT}`);
  });
}

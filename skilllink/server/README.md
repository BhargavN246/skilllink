# SkillLink API

## Run locally

1. Copy `.env.example` to `.env` and set `MONGO_URI` and a private `JWT_SECRET`.
2. Install packages with `npm install`.
3. Start MongoDB, then run `npm run dev`.

The API listens on port `5000` by default and seeds the initial service categories on startup. Create an administrator by assigning the `admin` role to a trusted user in MongoDB; public registration only accepts customer or worker roles.

## Main endpoints

All routes below are prefixed with `/api`. Protected routes require `Authorization: Bearer <token>`.

- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- `GET /categories`; administrator `POST /categories`, `PATCH /categories/:categoryId`
- `GET /workers`; worker profile `GET/PUT /workers/me/profile`
- Worker document upload: `POST /workers/me/documents` (`multipart/form-data`, field `documents`, up to five PDF/JPG/PNG files, 5 MB each)
- Administrator verification: `GET /admin/worker-verifications`, `GET /admin/worker-verifications/:profileId/documents/:filename`, `PATCH /admin/worker-verifications/:profileId`
- Customer requests: `POST/GET /requests`, `GET /requests/:requestId`, `PATCH /requests/:requestId/status`
- Quotes: `POST/GET /requests/:requestId/quotes`, `PATCH /quotes/:quoteId`, `POST /quotes/:quoteId/accept|reject`
- Bookings: `GET /bookings`; reviews: `POST /requests/:requestId/reviews`
- Conversation: `GET/POST /requests/:requestId/messages`
- Disputes: `POST /requests/:requestId/disputes`, `GET /disputes`; administrator resolution via `PATCH /disputes/:disputeId`
- Promotions: `GET /promotions`, customer `POST /promotions/validate`, administrator `POST/PATCH /admin/promotions`
- Payments: `POST /requests/:requestId/payments`, `GET /payments`; workers confirm cash via `PATCH /payments/:paymentId/cash-received`
- Notifications: `GET /notifications`, `PATCH /notifications/:notificationId/read`
- Administrator users: `GET /admin/users`, `PATCH /admin/users/:userId/status`

Online payments create Razorpay orders and remain pending until the signed webhook confirms payment. Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `.env`, then point the Razorpay webhook to `POST /api/payments/razorpay/webhook` and subscribe to `payment.captured` and `payment.failed`.

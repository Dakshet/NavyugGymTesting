// Runs before any module is loaded: the controller reads these at require time.
process.env.JWT_SECURE = "test-jwt-secret";
process.env.SPREADSHEETID = "test-sheet-id";
process.env.DRIVE_PHOTO_FOLDER_ID = "test-photo-folder";
process.env.CRON_SECRET = "test-cron-secret";
process.env.USER = "gym@example.com";
process.env.APP_PASSWORD = "test-app-password";
process.env.PRIVATE_KEY = "test-private-key";
process.env.CLIENT_EMAIL = "svc@example.com";

process.env.PAYMENT_TOKEN_SECRET = "test-payment-secret";
process.env.GYM_UPI_ID = "gym@testbank";
process.env.GYM_WHATSAPP_NUMBER = "919000000000";
process.env.GYM_EMAIL = "gym-contact@example.com";
process.env.REPORT_ADMIN_EMAILS = "first@example.com, Owner@Example.com";

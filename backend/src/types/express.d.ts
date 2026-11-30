import "multer";

export {};

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        organizationId: string;
        role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
      };
    }
  }
}

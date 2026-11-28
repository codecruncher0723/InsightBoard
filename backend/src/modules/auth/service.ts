import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User, Organization, Membership } from "../../../models";
import { AppError } from "../../errors";
import type { SignupInput, LoginInput } from "./schema";

type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

function generateToken(payload: {
  userId: string;
  organizationId: string;
  role: Role;
}) {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is missing");
  }

  return jwt.sign(payload, secret, { expiresIn: "1d" });
}

export async function signup(input: SignupInput) {
  // Hash outside the transaction: it is slow, and the transaction may be retried
  const passwordHash = await bcrypt.hash(input.password, 12);

  const session = await mongoose.startSession();

  try {
    let userId = "";
    let organizationId = "";

    await session.withTransaction(async () => {
      const existingUser = await User.exists({ email: input.email }).session(session);

      if (existingUser) {
        throw new AppError(409, "Email already registered");
      }

      const [user] = await User.create(
        [{ name: input.name, email: input.email, passwordHash }],
        { session }
      );

      const [organization] = await Organization.create(
        [{ name: input.organizationName, plan: "FREE" }],
        { session }
      );

      await Membership.create(
        [{ userId: user._id, organizationId: organization._id, role: "OWNER" }],
        { session }
      );

      userId = user._id.toString();
      organizationId = organization._id.toString();
    });

    const role: Role = "OWNER";

    return {
      userId,
      organizationId,
      role,
      token: generateToken({ userId, organizationId, role })
    };
  } finally {
    await session.endSession();
  }
}

export async function login(input: LoginInput) {
  const user = await User.findOne({ email: input.email });

  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);

  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  const membership = await Membership.findOne({ userId: user._id });

  if (!membership) {
    throw new AppError(401, "User membership not found");
  }

  const userId = user._id.toString();
  const organizationId = membership.organizationId.toString();
  const role = membership.role as Role;

  return {
    userId,
    organizationId,
    role,
    token: generateToken({ userId, organizationId, role })
  };
}
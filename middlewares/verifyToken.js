
import "dotenv/config";
import { createRemoteJWKSet, jwtVerify } from "jose";

// Public key diye JWT verify korar endpoint
const JWKS = createRemoteJWKSet(
  new URL(`${process.env.BETTER_AUTH_URL}/api/auth/jwks`),
);

export const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).send({
        message: "Unauthorized: Token Missing",
      });
    }

    const token = authHeader.split(" ")[1];

    // Signature, issuer ar audience ekhane check hoy
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: process.env.BETTER_AUTH_URL,
      audience: process.env.BETTER_AUTH_URL,
    });

    req.user = payload;

    next();
  } catch (error) {
    console.error("JWT Verification Failed:", error.message);

    res.status(401).send({
      message: "Unauthorized: Invalid or Expired Token",
    });
  }
};

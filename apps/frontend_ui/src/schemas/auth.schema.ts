import { z } from 'zod';

const email = z.string().trim().email('Enter a valid email address.').max(254, 'Email address is too long.');
const password = z.string().min(1, 'Enter your password.').max(128, 'Password is too long.');

export const signInSchema = z.object({ email, password });
export const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Your name must contain at least 2 characters.').max(100, 'Your name must be 100 characters or less.'),
  email,
  password: password.min(8, 'Use at least 8 characters.'),
});

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;

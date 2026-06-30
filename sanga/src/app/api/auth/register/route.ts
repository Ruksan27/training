import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { hashPassword, encryptSession } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const { email, username, password } = await request.json();

    // 1. Validation
    if (!email || !username || !password) {
      return NextResponse.json(
        { error: 'All fields (Email, Username, Password) are required.' },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    // 2. Check if email or username already exists
    const existingUsers = await query(
      'SELECT id, email, username FROM users WHERE email = ? OR username = ?',
      [email, username]
    );

    if (existingUsers && existingUsers.length > 0) {
      const exists = existingUsers[0];
      if (exists.email.toLowerCase() === email.toLowerCase()) {
        return NextResponse.json(
          { error: 'Email is already registered.' },
          { status: 400 }
        );
      }
      if (exists.username.toLowerCase() === username.toLowerCase()) {
        return NextResponse.json(
          { error: 'Username is already taken.' },
          { status: 400 }
        );
      }
    }

    // 3. Hash password and insert user
    const hashedPassword = hashPassword(password);
    const result = await query(
      'INSERT INTO users (email, username, password) VALUES (?, ?, ?)',
      [email, username, hashedPassword]
    );

    const userId = result.insertId;

    // 4. Create session
    const sessionData = { userId, username, email };
    const token = encryptSession(sessionData);

    const response = NextResponse.json(
      { message: 'Registration successful!', user: { id: userId, username, email } },
      { status: 201 }
    );

    // Set cookie
    response.cookies.set('sanga_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 1 week
    });

    return response;
  } catch (error: any) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred during registration.' },
      { status: 500 }
    );
  }
}

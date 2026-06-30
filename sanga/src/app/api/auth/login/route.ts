import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { verifyPassword, encryptSession } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    // 1. Validation
    if (!email || !password) {
      return NextResponse.json(
        { error: 'Both email and password are required.' },
        { status: 400 }
      );
    }

    // 2. Find user in database by email
    const users = await query(
      'SELECT id, email, username, password FROM users WHERE email = ?',
      [email]
    );

    if (!users || users.length === 0) {
      return NextResponse.json(
        { error: 'No account found with this email.' },
        { status: 400 }
      );
    }

    const user = users[0];

    // 3. Verify password
    const isPasswordCorrect = verifyPassword(password, user.password);
    if (!isPasswordCorrect) {
      return NextResponse.json(
        { error: 'Incorrect password. Please try again.' },
        { status: 400 }
      );
    }

    // 4. Create session
    const sessionData = { userId: user.id, username: user.username, email: user.email };
    const token = encryptSession(sessionData);

    const response = NextResponse.json(
      { message: 'Login successful!', user: { id: user.id, username: user.username, email: user.email } },
      { status: 200 }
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
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred during login.' },
      { status: 500 }
    );
  }
}

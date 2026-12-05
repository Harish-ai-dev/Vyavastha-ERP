import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const FEEDBACK_FILE = path.join(process.cwd(), 'user-feedback.json');

function readFeedback() {
  try {
    if (fs.existsSync(FEEDBACK_FILE)) {
      const data = fs.readFileSync(FEEDBACK_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error reading feedback file:', err);
  }
  return [];
}

function writeFeedback(data: any) {
  try {
    fs.writeFileSync(FEEDBACK_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing feedback file:', err);
  }
}

export async function GET() {
  const feedback = readFeedback();
  return NextResponse.json({ success: true, count: feedback.length, items: feedback });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const feedback = readFeedback();
    
    const existingIndex = feedback.findIndex((item: any) => item.id === body.id);
    if (existingIndex >= 0) {
      feedback[existingIndex] = { ...feedback[existingIndex], ...body, updatedAt: new Date().toISOString() };
    } else {
      feedback.push({
        id: body.id || `change-${Date.now()}`,
        timestamp: new Date().toISOString(),
        ...body,
        status: body.status || 'pending'
      });
    }
    
    writeFeedback(feedback);
    return NextResponse.json({ success: true, total: feedback.length });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    let feedback = readFeedback();
    if (id === 'all') {
      feedback = [];
    } else if (id) {
      feedback = feedback.filter((item: any) => item.id !== id);
    }
    writeFeedback(feedback);
    return NextResponse.json({ success: true, total: feedback.length });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

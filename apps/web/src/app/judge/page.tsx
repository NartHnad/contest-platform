'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function Judge() {
  const [data, setData] = useState<any[]>([]);

  async function download(id: string) {
    try {
      const response = await api(`/files/${id}/download`);
      window.open(response.data.url, '_blank', 'noopener,noreferrer');
    } catch (error: any) {
      alert(error.message);
    }
  }

  async function load() {
    try {
      const response = await api('/judging/assignments');
      setData(response.data);
    } catch {
      window.location.href = '/login';
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function score(id: string) {
    const raw = prompt('Điểm 0–100');
    if (raw === null) return;

    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      alert('Điểm phải là một số từ 0 đến 100.');
      return;
    }

    try {
      await api(`/judging/${id}/score`, {
        method: 'POST',
        body: JSON.stringify({ value, reason: 'Judge scoring' }),
      });
      alert('Đã lưu điểm');
      await load();
    } catch (error: any) {
      alert(error.message);
    }
  }

  return (
    <>
      <h1>Khu vực giám khảo</h1>
      <div className="grid">
        {data.map((assignment) => (
          <article className="card" key={assignment.id}>
            <span className="badge">
              Ẩn danh: {assignment.submission.id.slice(-8)}
            </span>
            <h2>
              {assignment.submission.versions[0]?.title ?? 'Không có tiêu đề'}
            </h2>
            <p>{assignment.submission.versions[0]?.content}</p>

            {assignment.submission.files
              ?.filter((file: any) => file.status === 'READY')
              .map((file: any) => (
                <p key={file.id}>
                  <button
                    className="small"
                    onClick={() => void download(file.id)}
                  >
                    Tải {file.originalName}
                  </button>
                </p>
              ))}

            <button onClick={() => void score(assignment.submission.id)}>
              Chấm điểm
            </button>
          </article>
        ))}
      </div>
    </>
  );
}

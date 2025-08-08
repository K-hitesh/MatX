import React, { useEffect, useState } from 'react';
import axios from 'axios';

const SiteHealthChecker = () => {
  const [status, setStatus] = useState([]);
  const [autoFixLogs, setAutoFixLogs] = useState([]);

  useEffect(() => {
    const checks = [];

    const runChecks = async () => {
      // ✅ Auth
      const token = localStorage.getItem('token');
      if (!token) {
        checks.push({ label: 'Auth Token', status: 'Missing', autoFix: 'Request new login' });
      }

      // ✅ Camera Access
      try {
        await navigator.mediaDevices.getUserMedia({ video: true });
        checks.push({ label: 'Camera Access', status: 'OK' });
      } catch {
        checks.push({ label: 'Camera Access', status: 'Blocked', autoFix: 'Ask permissions again' });
      }

      // ✅ TensorFlow Model
      try {
        const tf = await import('@tensorflow/tfjs');
        const model = await import('@tensorflow-models/coco-ssd');
        await tf.ready();
        const loadedModel = await model.load();
        if (loadedModel) checks.push({ label: 'TensorFlow Model', status: 'OK' });
      } catch {
        checks.push({ label: 'TensorFlow Model', status: 'Failed', autoFix: 'Reimport model' });
      }

      // ✅ API Check (Product fetch)
      try {
        const res = await axios.get('/api/products');
        if (res.data.length > 0) checks.push({ label: 'Product API', status: 'OK' });
      } catch {
        checks.push({ label: 'Product API', status: 'Error', autoFix: 'Retry or fallback' });
      }

      // ✅ Google Login
      const gsi = document.getElementById('g_id_onload');
      if (!gsi) {
        checks.push({ label: 'Google Login', status: 'Missing', autoFix: 'Reinit script' });
      }

      setStatus(checks);

      // Save to backend logs (optional)
      await axios.post('/api/site-health/logs', { checks });
    };

    runChecks();
  }, []);

  return (
    <div className="p-4 bg-white shadow rounded-lg">
      <h2 className="text-xl font-semibold mb-4">🛠️ Site Health Checker</h2>
      <ul className="space-y-2">
        {status.map((item, idx) => (
          <li key={idx} className={`p-2 rounded ${item.status === 'OK' ? 'bg-green-100' : 'bg-red-100'}`}>
            ✅ <strong>{item.label}</strong>: {item.status}
            {item.autoFix && <span className="ml-2 text-sm text-gray-500">→ Fix: {item.autoFix}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SiteHealthChecker;

import http from 'http';

http.get('http://localhost:8000/api/health', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('HTTP', res.statusCode, data));
}).on('error', err => console.error(err));

'use strict';

// O início e o login nunca podem cair por causa do banco: com o MySQL fora do
// ar, quem tem o cookie de sessão recebia um JSON 503 no lugar da página.
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'segredo-apenas-para-testes-automatizados';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_USER = 'teste';
process.env.DB_PASSWORD = 'teste';
process.env.DB_NAME = 'teste';
process.env.DB_SSL = 'false';
process.env.APP_URL = 'https://gbm-finance.com';
process.env.ALLOWED_ORIGINS = 'https://gbm-finance.com';
process.env.RESEND_API_KEY = 're_teste';
process.env.MP_ACCESS_TOKEN = 'teste';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const assinatura = require('cookie-signature');
const { app } = require('../index');
const { sessionStore } = require('../src/web/sessao');

const cookieDeSessao = `gbm_sid=${encodeURIComponent(`s:${assinatura.sign('sessao-de-teste', process.env.SESSION_SECRET)}`)}`;

test('banco fora do ar: início e login abrem normalmente para quem tem cookie', async (t) => {
    const original = sessionStore.get;
    t.after(() => { sessionStore.get = original; });
    sessionStore.get = (id, callback) => {
        const erro = new Error('connect ECONNREFUSED');
        erro.code = 'ECONNREFUSED';
        callback(erro);
    };
    for (const caminho of ['/', '/index.html', '/login.html']) {
        const resposta = await request(app).get(caminho).set('Cookie', cookieDeSessao).expect(200);
        assert.match(resposta.headers['content-type'], /html/, caminho);
        assert.doesNotMatch(resposta.text, /temporariamente indisponível/, caminho);
    }
});

test('banco travado: o início não espera mais que alguns instantes', async (t) => {
    const original = sessionStore.get;
    t.after(() => { sessionStore.get = original; });
    sessionStore.get = () => { /* nunca responde */ };
    const inicio = Date.now();
    const resposta = await request(app).get('/').set('Cookie', cookieDeSessao).expect(200);
    assert.match(resposta.text, /<html/i);
    assert.ok(Date.now() - inicio < 4000, 'a página inicial não pode ficar presa');
});

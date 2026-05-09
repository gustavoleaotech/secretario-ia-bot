/**
 * SECRETÁRIO IA — Bot Discord
 *
 * Escuta mensagens no canal configurado e encaminha para o n8n via webhook.
 * O n8n processa com Claude, salva no Notion e retorna a resposta via Discord Webhook.
 *
 * Variáveis de ambiente necessárias (.env):
 *   DISCORD_BOT_TOKEN    — Token do bot (Discord Developer Portal)
 *   TARGET_CHANNEL_ID   — ID do canal #secretaria onde os sócios enviam mensagens
 *   N8N_WEBHOOK_URL     — URL do webhook do n8n (gerada ao criar o nó Webhook no n8n)
 */

require('dotenv').config();
const { Client, GatewayIntentBits, Events } = require('discord.js');
const axios = require('axios');

// ─── Validação das variáveis de ambiente ────────────────────────────────────
const REQUIRED_VARS = ['DISCORD_BOT_TOKEN', 'TARGET_CHANNEL_ID', 'N8N_WEBHOOK_URL'];
for (const v of REQUIRED_VARS) {
  if (!process.env[v]) {
    console.error(`❌ Variável de ambiente ausente: ${v}`);
    process.exit(1);
  }
}

const DISCORD_BOT_TOKEN  = process.env.DISCORD_BOT_TOKEN;
const TARGET_CHANNEL_ID  = process.env.TARGET_CHANNEL_ID;
const N8N_WEBHOOK_URL    = process.env.N8N_WEBHOOK_URL;

// ─── Inicialização do cliente Discord ───────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,  // Requer ativação no Developer Portal
  ],
});

// ─── Evento: Bot pronto ──────────────────────────────────────────────────────
client.once(Events.ClientReady, (bot) => {
  console.log(`✅ Secretário IA online como: ${bot.user.tag}`);
  console.log(`📡 Monitorando canal: ${TARGET_CHANNEL_ID}`);
  bot.user.setActivity('📋 Secretariando os sócios', { type: 0 });
});

// ─── Evento: Nova mensagem ───────────────────────────────────────────────────
client.on(Events.MessageCreate, async (message) => {
  // Ignora mensagens de bots
  if (message.author.bot) return;

  // Ignora mensagens de outros canais
  if (message.channelId !== TARGET_CHANNEL_ID) return;

  // Ignora mensagens vazias
  const text = message.content?.trim();
  if (!text) return;

  // Extrai dados do autor
  const sender = message.member?.displayName || message.author.username;

  console.log(`📨 Nova mensagem de ${sender}: "${text.substring(0, 60)}..."`);

  try {
    // Envia para o n8n via webhook
    const response = await axios.post(
      N8N_WEBHOOK_URL,
      {
        text,
        sender,
        senderId:   message.author.id,
        channelId:  message.channelId,
        messageId:  message.id,
        guildId:    message.guildId,
        timestamp:  message.createdAt.toISOString(),
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 30000,  // 30 segundos
      }
    );

    console.log(`✅ Mensagem enviada ao n8n. Status: ${response.status}`);

    // Reação de confirmação de recebimento (opcional)
    await message.react('⏳').catch(() => {});

  } catch (error) {
    console.error(`❌ Erro ao enviar para n8n: ${error.message}`);

    // Avisa no canal em caso de erro
    await message.reply('⚠️ Não consegui processar sua mensagem agora. Tente novamente em instantes.')
      .catch(() => {});
  }
});

// ─── Tratamento de erros ─────────────────────────────────────────────────────
client.on(Events.Error, (error) => {
  console.error('Erro no cliente Discord:', error);
});

process.on('unhandledRejection', (error) => {
  console.error('Rejeição não tratada:', error);
});

// ─── Login ───────────────────────────────────────────────────────────────────
client.login(DISCORD_BOT_TOKEN);

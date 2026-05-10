require('dotenv').config();
const { Client, GatewayIntentBits, Events } = require('discord.js');
const axios = require('axios');

const REQUIRED_VARS = ['DISCORD_BOT_TOKEN', 'TARGET_CHANNEL_ID', 'N8N_WEBHOOK_URL'];
for (const v of REQUIRED_VARS) {
  if (!process.env[v]) {
    console.error(`❌ Variável de ambiente ausente: ${v}`);
    process.exit(1);
  }
}

const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const TARGET_CHANNEL_ID = process.env.TARGET_CHANNEL_ID;
const N8N_WEBHOOK_URL   = process.env.N8N_WEBHOOK_URL;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once(Events.ClientReady, (bot) => {
  console.log(`✅ Secretário IA online como: ${bot.user.tag}`);
  console.log(`📡 Monitorando canal: ${TARGET_CHANNEL_ID}`);
  bot.user.setActivity('📋 Secretariando os sócios', { type: 0 });
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  if (message.channelId !== TARGET_CHANNEL_ID) return;

  const text = message.content?.trim() || '';

  // Captura anexos
  const attachments = [];
  if (message.attachments.size > 0) {
    message.attachments.forEach(att => {
      attachments.push({
        name: att.name,
        url: att.url,
        contentType: att.contentType || 'desconhecido',
        size: att.size
      });
    });
  }

  // Ignora se não tem texto nem anexo
  if (!text && attachments.length === 0) return;

  const sender = message.member?.displayName || message.author.username;

  console.log(`📨 Nova mensagem de ${sender}: "${text.substring(0, 60)}"`);

  try {
    await axios.post(N8N_WEBHOOK_URL, {
      text: text || `[Documento enviado: ${attachments.map(a => a.name).join(', ')}]`,
      sender,
      senderId:  message.author.id,
      channelId: message.channelId,
      messageId: message.id,
      guildId:   message.guildId,
      timestamp: message.createdAt.toISOString(),
      attachments
    }, { headers: { 'Content-Type': 'application/json' }, timeout: 30000 });

    await message.react('⏳').catch(() => {});
  } catch (error) {
    console.error(`❌ Erro ao enviar para n8n: ${error.message}`);
    await message.reply('⚠️ Não consegui processar sua mensagem.').catch(() => {});
  }
});

client.on(Events.Error, (error) => {
  console.error('Erro no cliente Discord:', error);
});

process.on('unhandledRejection', (error) => {
  console.error('Rejeição não tratada:', error);
});

client.login(DISCORD_BOT_TOKEN);

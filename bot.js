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
    GatewayIntentBits.GuildMembers,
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

client.on('guildMemberAdd', async (member) => {
  try {
    await member.send({
      embeds: [{
        title: '👋 Bem-vindo ao Secretário IA da Clami!',
        description: 'Sou seu assistente inteligente. Basta mandar uma mensagem no canal e eu cuido do resto.',
        color: 0x5865F2,
        fields: [
          {
            name: '📋 O que eu consigo fazer',
            value:
              '✅ **Tarefas** — "Preciso ligar para o cliente amanhã"\n' +
              '📅 **Agenda** — "Marque reunião sexta às 14h com fulano@email.com"\n' +
              '💡 **Ideias** — "Ideia: criar um relatório semanal automático"\n' +
              '📄 **Documentos** — Anexe um arquivo e diga para guardar\n' +
              '📧 **E-mails** — "Manda e-mail para fulano@email.com sobre X"\n' +
              '🔔 **Lembretes** — "Me lembra de pagar o boleto na sexta"',
            inline: false
          },
          {
            name: '📌 Notion',
            value: '[Acessar painel do Secretário IA](https://www.notion.so/Secretario-IA-Clami-35bcc34ed1848042be9fd85a74ec0282)',
            inline: false
          },
          {
            name: '💬 Como usar',
            value: 'Escreva em linguagem natural, como se estivesse mandando mensagem para uma pessoa. Eu entendo o contexto e executo automaticamente.',
            inline: false
          }
        ],
        footer: { text: 'Clami • Secretário IA' }
      }]
    });
  } catch (e) {
    console.log(`Não foi possível enviar DM para ${member.user.tag}`);
  }
});

client.on(Events.Error, (error) => {
  console.error('Erro no cliente Discord:', error);
});

process.on('unhandledRejection', (error) => {
  console.error('Rejeição não tratada:', error);
});

client.login(DISCORD_BOT_TOKEN);

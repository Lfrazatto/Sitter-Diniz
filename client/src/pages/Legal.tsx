import { ArrowLeft } from "lucide-react";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import { useSeo } from "@/hooks/useSeo";

const UPDATED = "14 de dezembro de 2026";
const WHATSAPP = "https://wa.me/5511933753207";

type Section = { title: string; body: string[] };

function LegalLayout({ title, description, path, intro, sections }: { title: string; description: string; path: string; intro: string; sections: Section[] }) {
  useSeo({ title, description, path });
  return (
    <div className="site-shell legal-page">
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <SiteHeader />
      <main id="conteudo" className="ds-legal ds-section">
        <div className="ds-wrap ds-legal-wrap">
          <a className="ds-back" href="/"><ArrowLeft size={15} aria-hidden="true" /> Voltar ao site</a>
          <p className="ds-eyebrow"><span /> Diniz Sitter · documentos legais</p>
          <h1>{title}</h1>
          <p className="ds-legal-updated">Última atualização: {UPDATED}</p>
          <p className="ds-legal-intro">{intro}</p>
          <div className="ds-legal-body">
            {sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                {section.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </section>
            ))}
          </div>
          <div className="ds-legal-contact">
            <b>Fale com a responsável</b>
            <p>Mariana Diniz — Diniz Sitter, Osasco/SP. WhatsApp: (11) 93375-3207. <a href={WHATSAPP} target="_blank" rel="noreferrer">Abrir conversa no WhatsApp</a>.</p>
          </div>
          <div className="ds-legal-nav"><a className="ds-btn ds-btn-ghost ds-btn-sm" href="/politica-de-privacidade">Política de Privacidade</a><a className="ds-btn ds-btn-ghost ds-btn-sm" href="/termos-de-uso">Termos de Uso</a><a className="ds-btn ds-btn-sm" href="/">Voltar ao site</a></div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function Privacy() {
  return <LegalLayout
    title="Política de Privacidade"
    description="Saiba quais dados a Diniz Sitter coleta, por que coleta, como protege e como pedir acesso, correção ou exclusão, conforme a LGPD."
    path="/politica-de-privacidade"
    intro="Esta política explica como a Diniz Sitter trata os dados pessoais de tutores e visitantes do site, em conformidade com a Lei Geral de Proteção de Dados (Lei 13.709/2018)."
    sections={[
      { title: "Quem é a controladora", body: ["A controladora dos dados é Mariana Diniz, responsável pela Diniz Sitter, com atendimento em Osasco e região (SP). O contato para assuntos de privacidade é o WhatsApp (11) 93375-3207."] },
      { title: "Quais dados são coletados", body: [
        "Dados de identificação e contato: nome do tutor, número de WhatsApp e e-mail (usado para enviar confirmação, lembretes e convite de avaliação).",
        "Dados do pet: nome, espécie, raça, idade, peso, condições de saúde, medicamentos, alergias, rotina, contatos de emergência e orientações de acesso à casa — todos opcionais na ficha do pet.",
        "Depoimentos e fotos enviados voluntariamente na página de avaliações, com registro do consentimento para publicação.",
        "Dados do serviço contratado: serviços escolhidos, valores e horários.",
        "Endereço do atendimento: CEP, estado, cidade, bairro, rua, número, complemento e ponto de referência.",
        "Dados do agendamento: datas, horários, valores, código da reserva e histórico de atendimentos.",
        "Dados de pagamento: forma escolhida, valor, parcelas, situação e identificadores da transação (NSU/slug). O site nunca recebe nem armazena número de cartão, código de segurança ou senha bancária.",
        "Dados técnicos de segurança: endereço IP e registros de tentativas de acesso, usados apenas para prevenir fraude e abuso.",
      ] },
      { title: "Por que os dados são coletados", body: [
        "Para executar o serviço contratado: confirmar o agendamento, chegar ao endereço correto, cuidar do pet conforme combinado e manter o histórico.",
        "Para processar o pagamento por meio da InfinitePay e conferir a confirmação da cobrança.",
        "Para enviar notificações por e-mail à administradora sobre novo agendamento, pagamento pendente, pagamento aprovado, falha no pagamento, cancelamento e reembolso.",
        "Para cumprir obrigações legais e regulatórias e para proteger o site contra acessos indevidos (legítimo interesse).",
      ] },
      { title: "Como os dados são armazenados e protegidos", body: [
        "Os dados ficam em banco Cloudflare D1, com acesso restrito ao backend por meio de credenciais guardadas em secrets do Cloudflare Pages.",
        "Configurações sensíveis, como o e-mail administrativo, são cifradas com AES-GCM. O painel exige senha e sessão assinada em cookie HttpOnly, Secure e SameSite.",
        "O acesso às reservas pelo cliente usa código individual da reserva ou token exclusivo; a consulta apenas por telefone foi removida.",
        "Ainda que adote medidas técnicas e organizacionais adequadas, nenhum sistema é totalmente imune a incidentes. Em caso de incidente relevante, a controladora comunicará os titulares e a ANPD conforme a lei.",
      ] },
      { title: "Com quem os dados podem ser compartilhados", body: [
        "InfinitePay: processamento do pagamento e confirmação da transação.",
        "Resend: envio de e-mails de notificação à administradora.",
        "Cloudflare: hospedagem do site, banco de dados e proteção contra ataques.",
        "ViaCEP: preenchimento automático do endereço a partir do CEP (o CEP é enviado ao serviço, sem nome ou telefone).",
        "Autoridades públicas, quando houver obrigação legal.",
      ] },
      { title: "Transferência internacional", body: ["Os provedores Cloudflare, InfinitePay e Resend podem processar dados em servidores fora do Brasil. A transferência ocorre para execução do contrato e com base nas cláusulas contratuais e políticas de segurança desses fornecedores."] },
      { title: "Por quanto tempo os dados ficam guardados", body: [
        "Dados de agendamento e histórico financeiro são mantidos pelo prazo necessário à prestação do serviço e ao cumprimento de obrigações legais, fiscais e de defesa em processos.",
        "Registros de segurança (IP e tentativas de acesso) são mantidos por até 6 meses.",
        "Depois do prazo, os dados são excluídos ou anonimizados de forma segura.",
      ] },
      { title: "Cookies e armazenamento local", body: ["O site não usa cookies de publicidade nem rastreadores de terceiros. O navegador guarda, apenas no seu aparelho, os códigos e tokens das reservas feitas por você, para facilitar a consulta em “Minhas reservas”. Você pode apagar esses dados limpando o armazenamento do navegador."] },
      { title: "Seus direitos", body: [
        "Você pode pedir confirmação de tratamento, acesso, correção, anonimização, bloqueio, eliminação de dados desnecessários, portabilidade, informação sobre compartilhamentos e revogação de consentimento.",
        "Para exercer qualquer direito, envie uma mensagem pelo WhatsApp (11) 93375-3207 informando o código da reserva e o dado que deseja ajustar. A resposta é dada em até 15 dias.",
        "Você também pode registrar reclamação na Autoridade Nacional de Proteção de Dados (ANPD).",
      ] },
      { title: "Alterações desta política", body: ["Esta política pode ser atualizada para refletir mudanças no serviço ou na legislação. A data de atualização aparece no topo da página."] },
    ]}
  />;
}

export function Terms() {
  return <LegalLayout
    title="Termos de Uso"
    description="Regras de agendamento, pagamento, cancelamento e reembolso da Diniz Sitter, além das responsabilidades da prestadora e dos tutores."
    path="/termos-de-uso"
    intro="Estes termos valem para o uso do site e para a contratação dos serviços de pet sitter da Diniz Sitter. Ao agendar, você declara ter lido e concordado com as condições abaixo."
    sections={[
      { title: "Serviços oferecidos", body: [
        "A Diniz Sitter realiza visitas domiciliares, higiene e limpeza do ambiente, passeios, banho simples, fluido terapia conforme orientação veterinária e cuidados especiais para cães, gatos, aves e pets ornamentais, em Osasco e região.",
        "O serviço é de pet sitter e não substitui consulta, diagnóstico, internação ou qualquer procedimento veterinário. Em situação de risco, o tutor é avisado para providenciar atendimento profissional.",
        "Visitas avulsas acontecem de segunda a sexta, das 8h às 20h, e aos sábados, das 8h às 15h; não há atendimento avulso aos domingos. Pacotes podem incluir domingos, das 8h às 15h, conforme a capacidade da agenda e confirmação dos horários com Mariana.",
      ] },
      { title: "Agendamento", body: [
        "O agendamento é feito pelo site: escolha do serviço, data, um ou mais horários, dados do tutor, do pet e endereço completo do atendimento.",
        "Ao concluir a etapa de dados, o horário fica pré-reservado por 30 minutos enquanto o pagamento é feito. Se o pagamento não for aprovado nesse prazo, o horário volta a ficar disponível.",
        "A reserva só é considerada confirmada depois que o backend valida o pagamento na InfinitePay. Se outra pessoa ocupar o mesmo horário durante a finalização, a reserva entra em análise e a Mariana entra em contato para reorganizar o atendimento ou devolver o valor.",
        "São aceitos até 6 horários por reserva e reservas para até 120 dias à frente.",
      ] },
      { title: "Preços e pagamento", body: [
        "Os preços aparecem no site e são recalculados no servidor no momento da cobrança. Alterações de preço valem apenas para novas reservas.",
        "O pagamento é integral, no checkout hospedado da InfinitePay, por Pix ou cartão de crédito em até 12x, conforme as condições oferecidas pela instituição.",
        "A InfinitePay é a responsável pelo processamento financeiro. O site não armazena dados de cartão.",
        "Pagamentos presenciais (dinheiro, Pix na hora, cartão na maquininha ou InfiniteTap) podem ser registrados pela administração e ficam identificados como confirmação manual.",
      ] },
      { title: "Cancelamento", body: [
        "O tutor pode cancelar uma reserva confirmada em “Minhas reservas”, informando o código da reserva ou usando o navegador em que o agendamento foi feito.",
        "Cancelamentos comunicados com pelo menos 24 horas de antecedência têm direito à devolução integral do valor pago. Abaixo desse prazo, pode ser cobrada uma taxa de 30% para cobrir a reserva do horário.",
        "O cancelamento libera imediatamente o horário para outros tutores.",
      ] },
      { title: "Reembolsos", body: [
        "A InfinitePay não oferece estorno automático pela API. Por isso, o reembolso é processado manualmente pela Mariana no App ou na Conta Web da InfinitePay.",
        "O prazo é de até 5 dias úteis para iniciar a devolução, e o valor pode levar mais alguns dias para aparecer na conta ou na fatura, conforme prazos da operadora.",
        "O andamento fica registrado no painel como “Reembolso solicitado” e “Reembolso concluído”.",
      ] },
      { title: "Responsabilidades do tutor", body: [
        "Fornecer informações verdadeiras e completas sobre o pet, incluindo saúde, medicamentos, comportamento e restrições alimentares.",
        "Garantir acesso ao imóvel, água, ração, medicamentos e itens necessários durante a visita.",
        "Informar contato de emergência e autorizar previamente qualquer atendimento veterinário.",
        "Manter vacinas e controle de parasitas em dia.",
      ] },
      { title: "Responsabilidades da prestadora", body: [
        "Comparecer no horário combinado e executar os cuidados contratados com atenção e responsabilidade.",
        "Enviar atualizações e fotos durante o atendimento.",
        "Comunicar imediatamente qualquer alteração de saúde ou comportamento do pet.",
        "Manter sigilo sobre os dados pessoais do tutor, conforme a Política de Privacidade.",
      ] },
      { title: "Chaves e acesso à residência", body: [
        "O tutor combinou com a Mariana como o acesso será feito: presença no imóvel, chave entregue pessoalmente, cofre/portaria ou senha temporária. A forma combinada é registrada na ficha do pet.",
        "Chaves entregues ficam sob responsabilidade da Diniz Sitter apenas durante o período combinado e são devolvidas pessoalmente ao tutor ao final do contrato. Não são feitas cópias sem autorização escrita.",
        "Se o acesso falhar por informação incorreta ou ausência de autorização da portaria, a visita pode não ser realizada e o valor da visita é mantido, pois o horário ficou reservado.",
      ] },
      { title: "Emergências e saúde do pet", body: [
        "Em caso de acidente, mal-estar ou risco à saúde, a Mariana tenta contato imediato com o tutor e com o contato de emergência informado na ficha do pet.",
        "Quando o tutor não puder ser localizado e houver risco iminente, a Mariana pode encaminhar o pet ao atendimento veterinário indicado pelo tutor, acompanhando o caso e informando a família assim que possível.",
        "Custos veterinários de emergência são responsabilidade do tutor. A autorização para atendimento e o limite de gastos devem ser informados previamente.",
        "A fluido terapia e a administração de medicamentos só são realizadas com prescrição e orientação do médico-veterinário do pet.",
      ] },
      { title: "Fotos, atualizações e depoimentos", body: [
        "Durante o atendimento são enviadas fotos e mensagens ao tutor para acompanhamento. Essas imagens não são publicadas sem autorização.",
        "Depoimentos e fotos enviados na página de avaliações só são publicados após aprovação da Mariana e ficam vinculados ao consentimento registrado no momento do envio. O tutor pode pedir a remoção a qualquer momento.",
      ] },
      { title: "Limitações", body: [
        "A Diniz Sitter não se responsabiliza por danos decorrentes de informações incorretas fornecidas pelo tutor, de condições preexistentes de saúde não informadas ou de força maior.",
        "Não são realizados procedimentos veterinários invasivos; a fluido terapia depende de prescrição e orientação do médico-veterinário.",
      ] },
      { title: "Privacidade", body: ["O tratamento de dados pessoais segue a Política de Privacidade disponível em /politica-de-privacidade, parte integrante destes termos."] },
      { title: "Foro e legislação", body: ["Estes termos são regidos pelas leis brasileiras, em especial o Código de Defesa do Consumidor e a LGPD. Fica eleito o foro da comarca de Osasco/SP para eventuais controvérsias."] },
    ]}
  />;
}

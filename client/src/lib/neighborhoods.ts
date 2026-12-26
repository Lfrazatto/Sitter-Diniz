export type Neighborhood = {
  slug: string;
  name: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  paragraphs: string[];
  faq: { question: string; answer: string }[];
};

/**
 * Páginas locais por bairro de Osasco. Cada uma tem texto próprio: nada de
 * conteúdo duplicado entre bairros. Não há afirmações sobre números de
 * clientes ou endereços que não possam ser verificados.
 */
export const neighborhoods: Neighborhood[] = [
  {
    slug: "centro",
    name: "Centro",
    metaTitle: "Pet sitter no Centro de Osasco | Visitas domiciliares — Diniz Sitter",
    metaDescription: "Pet sitter no Centro de Osasco: visita domiciliar, banho simples, passeios e cuidados especiais no apartamento ou na casa do seu pet. Agende online.",
    intro: "Quem mora no Centro de Osasco e trabalha fora o dia inteiro sabe como é voltar para casa preocupado com o pet. A Diniz Sitter vai até o seu endereço, segue a rotina combinada e envia fotos e recados durante a visita.",
    paragraphs: [
      "No Centro, muitos tutores moram em apartamentos e precisam de alguém para descer o cachorro, trocar a água e limpar a caixa de areia no meio do dia. A visita domiciliar cobre essas tarefas em um único horário, sem tirar o animal do ambiente conhecido.",
      "Para gatos, a visita costuma ser mais curta e silenciosa: alimentação, água, areia limpa e um tempo de companhia sem forçar contato. Para cães, o passeio pode ser combinado no mesmo atendimento, com trajeto adaptado ao porte e ao comportamento na rua.",
      "O agendamento é feito pelo site, com Pix ou cartão no checkout da InfinitePay. Você escolhe a data, quantos horários quiser no mesmo dia e recebe a confirmação por e-mail.",
    ],
    faq: [
      { question: "Vocês atendem apartamentos no Centro de Osasco?", answer: "Sim. Basta informar no agendamento as instruções de acesso: portaria, interfone, senha ou onde a chave fica." },
      { question: "É possível marcar dois horários no mesmo dia?", answer: "Sim, até 6 visitas na mesma data, por exemplo pela manhã e no fim da tarde." },
      { question: "Como funciona o pagamento?", answer: "O pagamento é feito no checkout seguro da InfinitePay, com Pix ou cartão, antes da confirmação da reserva." },
    ],
  },
  {
    slug: "km-18",
    name: "Km 18",
    metaTitle: "Pet sitter no Km 18, Osasco | Cuidado em casa — Diniz Sitter",
    metaDescription: "Pet sitter no Km 18: visita domiciliar para cães, gatos, aves e pets ornamentais, com alimentação, higiene e atualizações durante a visita. Agende online.",
    intro: "No Km 18, entre casas com quintal e ruas mais tranquilas, muitos pets passam boa parte do dia sozinhos. A visita domiciliar garante companhia, alimentação no horário e um olhar atento a qualquer mudança de comportamento.",
    paragraphs: [
      "Cães que ficam no quintal precisam de água fresca, sombra e conferência do portão. Na visita, a Mariana verifica o ambiente, repõe a água, serve a alimentação combinada e registra como o pet estava — tudo o que você veria se estivesse em casa.",
      "Gatos, aves e pets ornamentais também são atendidos: caixa de areia, comedouro, bebedouro e a rotina de cada um. Animais idosos ou em recuperação têm atenção redobrada, seguindo as orientações do veterinário.",
      "Se o seu pet precisa de medicação em horário fixo, informe nome, dose e forma de administrar na ficha do pet durante o agendamento.",
    ],
    faq: [
      { question: "Atendem casas com quintal no Km 18?", answer: "Sim. As instruções de acesso e os cuidados com portões e cercas podem ser descritos na ficha do pet." },
      { question: "Vocês administram medicamentos?", answer: "Sim, quando prescritos pelo veterinário e com a dose e o horário informados pelo tutor." },
      { question: "Com quanto tempo de antecedência devo agendar?", answer: "O ideal é agendar com pelo menos um dia de antecedência para garantir o horário desejado." },
    ],
  },
  {
    slug: "presidente-altino",
    name: "Presidente Altino",
    metaTitle: "Pet sitter em Presidente Altino, Osasco | Diniz Sitter",
    metaDescription: "Pet sitter em Presidente Altino: visitas domiciliares para quem sai cedo para o trabalho ou viaja, com fotos e recados durante o atendimento.",
    intro: "Presidente Altino tem muita gente que sai cedo e volta tarde por causa do trem. Para esses tutores, a visita no meio do dia faz diferença: o pet come, bebe água, faz as necessidades e recebe companhia.",
    paragraphs: [
      "A visita pode incluir passeio curto, troca de água, alimentação, limpeza de tapetes e caixa de areia. No fim, você recebe uma atualização com o que foi feito e como o pet se comportou.",
      "Para viagens mais longas, é possível combinar visitas diárias ou em dias alternados, sempre com a mesma rotina registrada na ficha do pet — alimentação, porção, medicamentos e horários.",
      "Quem tem dois ou mais pets pode informar todos no mesmo cadastro, com as particularidades de cada um: quem come separado, quem tem medo de barulho, quem precisa de mais tempo de brincadeira.",
    ],
    faq: [
      { question: "Atendem perto da estação de Presidente Altino?", answer: "A área de cobertura é a cidade de Osasco e região; informe o CEP no agendamento para confirmar o deslocamento." },
      { question: "Posso agendar visitas durante uma viagem?", answer: "Sim. É possível marcar visitas diárias ou em dias alternados, com a mesma rotina em cada uma." },
      { question: "O que preciso deixar separado para a visita?", answer: "Ração ou comida úmida na porção certa, água, areia, sacolinhas e os medicamentos com a instrução por escrito." },
    ],
  },
  {
    slug: "vila-yara",
    name: "Vila Yara",
    metaTitle: "Pet sitter na Vila Yara, Osasco | Cuidado domiciliar — Diniz Sitter",
    metaDescription: "Pet sitter na Vila Yara: visita domiciliar, banho simples e passeios para cães e gatos, com agendamento online e pagamento por Pix ou cartão.",
    intro: "Na Vila Yara, perto do comércio e de prédios residenciais, a rotina é corrida. A Diniz Sitter entra nessa rotina para que o seu pet continue com alimentação, higiene e companhia nos horários de sempre.",
    paragraphs: [
      "Em apartamento, a visita costuma incluir a descida para o passeio, troca de água, alimentação e limpeza da caixa de areia. O tempo de cada tarefa é combinado antes do primeiro atendimento.",
      "O banho simples também pode ser feito em casa, com água na temperatura certa e pausas quando o pet se incomoda. É uma opção para quem tem animal idoso ou medo de pet shop.",
      "Se você trabalha perto da Vila Yara, dá para acompanhar a visita pelas atualizações e voltar para casa sem pressa.",
    ],
    faq: [
      { question: "Fazem banho em casa na Vila Yara?", answer: "Sim, o banho simples é um dos serviços disponíveis, sempre no ambiente do pet." },
      { question: "Atendem gatos que não gostam de estranhos?", answer: "Sim. A visita é feita no ritmo do gato, sem forçar contato; o foco fica na alimentação, na água e na caixa de areia." },
      { question: "Como sei que a visita aconteceu?", answer: "Você recebe fotos e um recado com o que foi feito durante o atendimento." },
    ],
  },
  {
    slug: "jardim-dabril",
    name: "Jardim D'Abril",
    metaTitle: "Pet sitter no Jardim D'Abril, Osasco | Visita em casa — Diniz Sitter",
    metaDescription: "Pet sitter no Jardim D'Abril: visitas para cães, gatos, aves e pets ornamentais, com rotina registrada e atualizações para o tutor. Agende online.",
    intro: "No Jardim D'Abril, casas e ruas residenciais pedem um cuidado que respeite o jeito de cada pet. A visita acontece no ambiente dele, com a rotina que ele já conhece.",
    paragraphs: [
      "Aves e pequenos animais também estão no catálogo: troca de água, alimentação específica e conferência do ambiente. Cada espécie tem uma orientação própria, e isso fica registrado antes do atendimento.",
      "Para cães, o passeio pode ser incluído ou feito separadamente, sempre com coleira ou peitoral indicados pelo tutor e trajeto adaptado ao clima e ao comportamento do animal.",
      "Pets idosos ou em pós-operatório recebem atenção extra: repouso, medicação no horário e observação de sinais como apetite, sede e disposição.",
    ],
    faq: [
      { question: "Atendem aves e pets ornamentais no Jardim D'Abril?", answer: "Sim. Calopsitas, papagaios, coelhos, hamsters, porquinhos-da-índia e jabutis estão entre os animais atendidos." },
      { question: "Dá para incluir passeio na visita?", answer: "Sim, o passeio pode ser combinado junto com a visita domiciliar no mesmo agendamento." },
      { question: "Como são tratados pets idosos?", answer: "Com rotina mais calma, atenção à mobilidade e observação de qualquer alteração, seguindo as orientações do tutor e do veterinário." },
    ],
  },
  {
    slug: "bela-vista",
    name: "Bela Vista",
    metaTitle: "Pet sitter na Bela Vista, Osasco | Diniz Sitter",
    metaDescription: "Pet sitter na Bela Vista, Osasco: visita domiciliar, higiene, passeios e cuidados especiais para o seu pet, com horários das 8h às 20h.",
    intro: "Na Bela Vista, quem tem rotina de trabalho fora de casa encontra na visita domiciliar uma forma de manter o pet cuidado sem mudar a rotina dele para um hotel ou creche.",
    paragraphs: [
      "A visita cobre alimentação, água, higiene do ambiente e companhia. Para cães mais ativos, o passeio entra como atividade; para gatos, o tempo de brincadeira respeita o ritmo do animal.",
      "O atendimento é de segunda a sexta, das 8h às 20h, e aos sábados, das 8h às 15h. A última visita do dia começa respeitando a duração do serviço escolhido, para que nada termine depois do fechamento.",
      "Toda reserva é confirmada por e-mail e fica disponível em Minhas reservas, com código para consulta e possibilidade de cancelamento.",
    ],
    faq: [
      { question: "Qual o horário de atendimento na Bela Vista?", answer: "Avulsos: segunda a sexta, das 8h às 20h, e sábado, das 8h às 15h; não há atendimento avulso aos domingos. Pacotes podem incluir domingo, das 8h às 15h, conforme disponibilidade." },
      { question: "Posso cancelar uma reserva?", answer: "Sim, pelo link de Minhas reservas, com o código e o e-mail usados no agendamento." },
      { question: "O pagamento é feito antes da visita?", answer: "Sim, no checkout da InfinitePay, com Pix ou cartão; a reserva é confirmada após a validação do pagamento." },
    ],
  },
];

export const neighborhoodBySlug = (slug: string) => neighborhoods.find((item) => item.slug === slug);

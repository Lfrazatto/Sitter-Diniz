export type ServiceFaq = { question: string; answer: string };

export type ServiceContent = {
  id: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  h1Em: string;
  intro: string;
  includes: string[];
  ideal: string[];
  faq: ServiceFaq[];
};

/**
 * Conteúdo editorial das páginas /servicos/:slug. Os valores continuam vindo do
 * painel (/api/settings); aqui fica apenas texto, SEO e perguntas frequentes.
 */
export const servicesContent: ServiceContent[] = [
  {
    id: "viagem",
    slug: "visita-domiciliar",
    metaTitle: "Visita domiciliar para pets em Osasco | Diniz Sitter",
    metaDescription: "Visita domiciliar em Osasco: alimentação, água, higiene, companhia e fotos durante a visita. Pet sitter com formação em Auxiliar Veterinária. Agende online.",
    h1: "Visita domiciliar para o seu pet,",
    h1Em: "no conforto da sua casa.",
    intro: "A visita domiciliar é o cuidado clássico do pet sitter: a Mariana vai até a sua casa, segue a rotina combinada e envia atualizações enquanto você está fora — em viagens, no trabalho ou em um compromisso no dia.",
    includes: [
      "Troca de água e alimentação conforme a rotina do pet",
      "Limpeza de potes, tapetes, fezes, urina e caixa de areia",
      "Companhia e brincadeiras no ritmo do animal",
      "Fotos, vídeos e recados enviados durante a visita",
      "Observação de comportamento e aviso de qualquer alteração",
    ],
    ideal: [
      "Cães e gatos que ficam melhor no ambiente de casa",
      "Tutores que viajam por um ou vários dias",
      "Pets idosos ou que estranham mudança de lugar",
    ],
    faq: [
      { question: "Quantas visitas por dia o meu pet precisa?", answer: "Depende da rotina dele. Gatos costumam ficar bem com uma visita diária; cães podem precisar de duas ou mais. A quantidade é combinada antes da reserva e você pode marcar até 6 horários na mesma data." },
      { question: "Quanto tempo dura cada visita?", answer: "A duração é definida no momento do agendamento e aparece junto com o valor. O valor é calculado por visita, e não por hora." },
      { question: "Eu recebo notícias durante a visita?", answer: "Sim. A Mariana envia fotos, vídeos e recados pelo WhatsApp ou pelo e-mail cadastrado, mostrando como o pet está." },
      { question: "Posso deixar instruções específicas?", answer: "Sim. Na ficha do pet, dentro do agendamento, você registra alimentação, medicamentos, manias e particularidades. Essas informações ficam salvas para as próximas reservas." },
    ],
  },
  {
    id: "pos",
    slug: "pos-operatorio",
    metaTitle: "Cuidados pós-operatórios para pets em Osasco | Diniz Sitter",
    metaDescription: "Acompanhamento pós-operatório em casa: medicação, repouso, observação de sinais e atualizações para o tutor. Pet sitter com formação em Auxiliar Veterinária.",
    h1: "Pós-operatório com calma",
    h1Em: "e atenção aos sinais.",
    intro: "Depois de uma cirurgia, o pet precisa de repouso, medicação no horário e alguém atento a qualquer mudança. A visita pós-operatória segue as orientações do veterinário e mantém o animal no ambiente onde ele já se sente seguro.",
    includes: [
      "Medicação nos horários indicados pelo veterinário",
      "Conferência de curativo, colar e local da cirurgia",
      "Água e alimentação conforme a liberação do veterinário",
      "Contenção leve para o repouso, sem estresse desnecessário",
      "Registro de sinais e comunicação imediata de alterações",
    ],
    ideal: [
      "Pets em recuperação de castração ou cirurgias ortopédicas",
      "Tutores que trabalham fora e não conseguem medicar no horário",
      "Animais que ficam ansiosos em internação",
    ],
    faq: [
      { question: "Vocês substituem o veterinário?", answer: "Não. O serviço de pet sitter não substitui consultas, diagnósticos ou procedimentos veterinários. Em caso de necessidade, o tutor é avisado e orientado a buscar atendimento profissional." },
      { question: "A medicação é aplicada por quem?", answer: "Pela Mariana, seguindo exatamente a prescrição e a via indicada pelo veterinário (oral, tópica ou injetável, quando autorizada). A receita é registrada na ficha do pet." },
      { question: "E se o pet apresentar algum sinal diferente?", answer: "A alteração é registrada e comunicada imediatamente ao tutor, com foto ou vídeo quando possível, para decisão junto ao veterinário." },
      { question: "Preciso informar a cirurgia?", answer: "Sim. Informe o procedimento, a data e as orientações recebidas. Assim o cuidado é planejado dentro do que foi liberado." },
    ],
  },
  {
    id: "fluido",
    slug: "fluido-terapia",
    metaTitle: "Fluido terapia para pets em Osasco | Diniz Sitter",
    metaDescription: "Administração de fluido terapia em casa, com técnica e calma, conforme orientação veterinária. Agende a visita em Osasco e região.",
    h1: "Fluido terapia com técnica,",
    h1Em: "calma e horário cumprido.",
    intro: "Pets com doença renal ou em tratamento específico podem precisar de fluido subcutâneo em dias determinados. A visita garante que a aplicação aconteça no horário, com material preparado e o animal em um ambiente tranquilo.",
    includes: [
      "Aplicação de fluido subcutâneo conforme prescrição",
      "Conferência de material, validade e temperatura",
      "Acompanhamento do pet durante e após a aplicação",
      "Registro da quantidade administrada e do local",
      "Comunicação de qualquer intercorrência ao tutor",
    ],
    ideal: [
      "Pets em tratamento renal com prescrição de fluido",
      "Tutores sem disponibilidade no horário indicado",
      "Animais que ficam agitados em clínica",
    ],
    faq: [
      { question: "Preciso ter o material em casa?", answer: "Sim. O fluido, o equipo e as agulhas são prescritos pelo veterinário e normalmente adquiridos pelo tutor. A Mariana confere tudo antes da aplicação." },
      { question: "A aplicação dói?", answer: "O procedimento é subcutâneo e costuma ser bem tolerado. A Mariana faz a contenção com calma e acompanha o pet durante todo o processo." },
      { question: "Posso remarcar uma aplicação?", answer: "Sim, com antecedência pelo WhatsApp. Alterações de horário dependem da agenda e da orientação veterinária." },
      { question: "O serviço inclui avaliação clínica?", answer: "Não. O trabalho é de apoio à rotina prescrita. Qualquer dúvida sobre dose ou tratamento é direcionada ao veterinário responsável." },
    ],
  },
  {
    id: "banho",
    slug: "banho-simples",
    metaTitle: "Banho simples em casa para pets em Osasco | Diniz Sitter",
    metaDescription: "Banho simples domiciliar para cães e gatos, com calma e atenção ao jeito de cada pet. Agende o banho em Osasco e região.",
    h1: "Banho simples,",
    h1Em: "com o jeito do seu pet.",
    intro: "Para muitos pets, sair de casa para tomar banho é o mais estressante do dia. O banho simples domiciliar acontece no ambiente conhecido, com água na temperatura certa e pausas sempre que o animal precisa.",
    includes: [
      "Banho com shampoo adequado ao tipo de pelagem",
      "Secagem cuidadosa, respeitando o limite do pet",
      "Limpeza de ouvidos externos, quando combinado",
      "Escovação leve e conferência de pele e unhas",
      "Fotos do antes e depois para o tutor",
    ],
    ideal: [
      "Cães e gatos que estranham pet shop",
      "Pets idosos ou com mobilidade reduzida",
      "Tutores que preferem acompanhar o banho em casa",
    ],
    faq: [
      { question: "O banho inclui tosa?", answer: "Não. O serviço é o banho simples. Tosa e outros procedimentos estéticos são avaliados à parte e só entram no catálogo com aprovação da Mariana." },
      { question: "Vocês levam o shampoo?", answer: "O shampoo adequado pode ser combinado antes da visita. Se o pet tem dermatite ou indicação veterinária, use o produto prescrito e informe na ficha." },
      { question: "Meu gato aceita banho?", answer: "Alguns gatos toleram bem, outros não. A Mariana avalia o comportamento e interrompe se o animal ficar muito estressado — o bem-estar vem antes do banho." },
      { question: "Com que frequência posso agendar?", answer: "Depende da pelagem e da orientação do veterinário. A agenda é combinada caso a caso, respeitando os horários disponíveis." },
    ],
  },
  {
    id: "alimentacao",
    slug: "alimentacao-e-hidratacao",
    metaTitle: "Alimentação e hidratação de pets em Osasco | Diniz Sitter",
    metaDescription: "Visita para alimentação e hidratação: comida na medida, água fresca, potes higienizados e petiscos autorizados. Agende em Osasco e região.",
    h1: "Comida na medida,",
    h1Em: "água sempre fresca.",
    intro: "A alimentação é uma das partes mais importantes da rotina de um pet — e uma das que mais mudam quando o tutor viaja. A visita garante a refeição no horário, a quantidade certa e o registro de tudo o que foi servido.",
    includes: [
      "Refeições na quantidade e no horário combinados",
      "Troca de água e higienização dos potes",
      "Petiscos somente se autorizados pelo tutor",
      "Registro do que foi servido e do apetite do pet",
      "Observação de vômito, diarreia ou recusa alimentar",
    ],
    ideal: [
      "Pets com dieta específica ou ração medicamentosa",
      "Filhotes e idosos com refeições fracionadas",
      "Tutores ausentes por algumas horas ou vários dias",
    ],
    faq: [
      { question: "Vocês administram medicamento junto da comida?", answer: "Sim, quando o veterinário autoriza e o medicamento é oral. A prescrição fica registrada na ficha do pet." },
      { question: "E se o pet não quiser comer?", answer: "A recusa é registrada e comunicada ao tutor no mesmo dia, com orientação para observar ou procurar o veterinário." },
      { question: "Posso deixar a comida separada por refeição?", answer: "Sim, é a forma mais segura. Deixe porções identificadas e as instruções escritas na ficha do agendamento." },
      { question: "O serviço inclui passeio?", answer: "Não. Alimentação e hidratação são um serviço específico; o passeio pode ser adicionado como outro serviço na mesma reserva." },
    ],
  },
  {
    id: "higiene",
    slug: "higiene-e-limpeza",
    metaTitle: "Higiene e limpeza do ambiente do pet em Osasco | Diniz Sitter",
    metaDescription: "Limpeza de caixa de areia, tapetes, fezes e urina durante a visita domiciliar em Osasco. Ambiente limpo e seguro para o seu pet.",
    h1: "Ambiente limpo,",
    h1Em: "rotina preservada.",
    intro: "Gatos são especialmente sensíveis a caixa de areia suja; cães também precisam de um espaço limpo enquanto o tutor está fora. A visita de higiene mantém o ambiente seguro e evita que o pet mude hábitos por causa da sujeira.",
    includes: [
      "Limpeza da caixa de areia e troca quando necessário",
      "Recolhimento de fezes e limpeza de urina",
      "Troca de tapetes higiênicos e forros",
      "Higienização de potes e áreas de alimentação",
      "Conferência de cheiro, umidade e possíveis focos",
    ],
    ideal: [
      "Gatos que usam caixa de areia",
      "Filhotes em fase de tapete higiênico",
      "Tutores ausentes por mais de um dia",
    ],
    faq: [
      { question: "Vocês levam a areia?", answer: "Não. A areia e os tapetes são fornecidos pelo tutor e deixados em local combinado. A Mariana faz a limpeza e a troca." },
      { question: "Que produtos são usados?", answer: "Produtos seguros para pets, sem perfume forte. Se o seu pet tem alergia ou o veterinário indicou um produto específico, informe na ficha." },
      { question: "A limpeza inclui a casa toda?", answer: "O foco é o ambiente do pet: caixa, tapetes, potes e os pontos que ele usa. Limpeza geral da casa é avaliada à parte." },
      { question: "Posso juntar com a visita domiciliar?", answer: "Sim. Na mesma reserva você pode escolher mais de um serviço e os horários que precisar." },
    ],
  },
  {
    id: "passeios",
    slug: "passeios-e-atividades",
    metaTitle: "Passeio de cães em Osasco | Diniz Sitter",
    metaDescription: "Passeios combinados, exercícios e atividades adequadas ao seu cão em Osasco e região. Pet sitter com formação em Auxiliar Veterinária.",
    h1: "Passeio no ritmo certo,",
    h1Em: "para gastar energia.",
    intro: "Cão que passeia volta para casa mais tranquilo. O passeio é combinado conforme o porte, a idade e o comportamento do animal, com trajeto escolhido para evitar estresse e calor excessivo.",
    includes: [
      "Passeio com guia e coleira conferidas antes de sair",
      "Trajeto adaptado ao porte, idade e temperamento",
      "Água disponível em dias quentes",
      "Registro de necessidades feitas durante o passeio",
      "Fotos e recado ao final da atividade",
    ],
    ideal: [
      "Cães que ficam sozinhos durante o dia",
      "Pets com energia alta e rotina de exercício",
      "Tutores com mobilidade reduzida ou agenda apertada",
    ],
    faq: [
      { question: "Qual é a duração do passeio?", answer: "A duração é definida no agendamento e aparece junto com o valor. Passeios longos em dias quentes são ajustados para proteger o pet." },
      { question: "Vocês passeiam com cães reativos?", answer: "A avaliação é feita caso a caso. Cães com histórico de agressividade precisam de informações detalhadas e podem não ser aceitos, para segurança de todos." },
      { question: "O passeio acontece mesmo com chuva?", answer: "Chuva forte é avaliada com o tutor: pode ser remarcado ou substituído por atividade dentro de casa, sempre com acordo prévio." },
      { question: "Posso agendar mais de um passeio por dia?", answer: "Sim, até 6 horários na mesma data, conforme a agenda disponível." },
    ],
  },
  {
    id: "especiais",
    slug: "cuidados-especiais",
    metaTitle: "Cuidados especiais para pets idosos e com necessidades | Diniz Sitter",
    metaDescription: "Cuidados especiais em casa: medicação orientada, atenção a idosos, pets com necessidades e observação de alterações. Osasco e região.",
    h1: "Cuidados especiais",
    h1Em: "para quem precisa de mais.",
    intro: "Pets idosos, com deficiência ou em tratamento contínuo precisam de um olhar mais atento. Este serviço reúne medicação, mobilidade assistida e observação cuidadosa, sempre dentro do que o veterinário orientou.",
    includes: [
      "Medicação orientada, com registro de horário e dose",
      "Apoio à mobilidade e troca de posição de pets acamados",
      "Atenção redobrada a apetite, água e comportamento",
      "Higiene básica e conforto do ambiente",
      "Comunicação imediata de qualquer alteração",
    ],
    ideal: [
      "Pets idosos com rotina de medicação",
      "Animais com deficiência física ou mobilidade reduzida",
      "Tutores que precisam de cobertura em dias específicos",
    ],
    faq: [
      { question: "Vocês cuidam de pets acamados?", answer: "Sim, com as orientações do veterinário sobre posicionamento, feridas e alimentação. Informe o quadro clínico completo na ficha do pet." },
      { question: "É possível aplicar injeção?", answer: "Somente quando houver prescrição e autorização expressa do tutor, com o medicamento e o material fornecidos. A via e a dose seguem a receita." },
      { question: "E se for preciso levar ao veterinário?", answer: "A Mariana avisa o tutor imediatamente. Transporte e decisões clínicas são do tutor; o serviço não inclui consulta ou procedimento." },
      { question: "Atendem aves e pequenos animais?", answer: "Cães, gatos, aves e pequenos animais são atendidos, com rotina adaptada à espécie. Conte os detalhes no primeiro contato." },
    ],
  },
];

export const serviceBySlug = (slug: string) => servicesContent.find((service) => service.slug === slug);

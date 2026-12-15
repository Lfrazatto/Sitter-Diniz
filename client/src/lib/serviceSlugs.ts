/**
 * Só o par id → endereço de cada serviço. Fica separado do texto editorial
 * (servicesContent) para a home e o rodapé não carregarem as páginas inteiras.
 */
export const serviceSlugs: Record<string, string> = {
  viagem: "visita-domiciliar",
  pos: "pos-operatorio",
  fluido: "fluido-terapia",
  banho: "banho-simples",
  higiene: "higiene-e-limpeza",
  passeios: "passeios-e-atividades",
  especiais: "cuidados-especiais",
};

export const serviceSlug = (id: string) => serviceSlugs[id] || "";

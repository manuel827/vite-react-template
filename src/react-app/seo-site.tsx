/* eslint-disable react-refresh/only-export-components -- prerender exports route data for the build. */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import matchData from "../../data/palpites.json";
import type { Tip } from "./lib/supabase";
import { supabase } from "./lib/supabase";
import "./seo-site.css";

const siteOrigin = "https://soccerpalpites.com";

function angolaDate(offset = 0) {
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Africa/Luanda",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(new Date());
	const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
	const date = new Date(`${values.year}-${values.month}-${values.day}T12:00:00Z`);
	date.setUTCDate(date.getUTCDate() + offset);
	return date.toISOString().slice(0, 10);
}

function matchTitle(timeA: string, timeB: string) {
	let title = `Palpite ${timeA} vs ${timeB}: Análise e Prognóstico | Angola`;
	if (title.length > 60) {
		const shorten = (name: string) => name.length > 12 ? `${name.slice(0, 11).trimEnd()}…` : name;
		title = `Palpite ${shorten(timeA)} vs ${shorten(timeB)}: Análise | Angola`;
	}
	if (title.length < 50) title += " | Hoje";
	if (title.length < 50) title += " futebol";
	return title;
}

function descriptionLength(description: string) {
	let result = description;
	for (const suffix of [" Mais no guia.", " Confira os dados.", " Saiba mais."]) {
		if (result.length >= 140 || result.length + suffix.length > 160) break;
		result += suffix;
	}
	if (result.length > 160) return `${result.slice(0, 157)}…`;
	return result;
}

type Guide = {
	path: string;
	title: string;
	description: string;
	h1: string;
	intro: string;
	steps: { title: string; text: string }[];
	facts: { title: string; text: string }[];
	tips: string[];
	errors: string[];
};

type EditorialMatch = {
	slug: string;
	timeA: string;
	timeB: string;
	liga: string;
	dataHora: string;
	mercado: string;
	odd: number;
	analise: string;
	resultado?: string;
};

const guides: Guide[] = [
	{
		path: "/guia-completo",
		title: "Guia de Apostas em Angola: Contas e Pagamentos",
		description: "Guia prático para usar ElephantBet, PremierBet e BantuBet em Angola: conta, verificação, pagamentos, levantamentos e cuidados essenciais.",
		h1: "Guia completo de apostas e pagamentos em Angola",
		intro: "Este guia reúne os passos gerais para compreender contas, depósitos e levantamentos nas casas ElephantBet, PremierBet e BantuBet. Os menus e as regras podem mudar; confirme sempre os dados na aplicação oficial antes de pagar.",
		steps: [
			{ title: "Crie a conta com os seus dados", text: "Use um número activo e dados verdadeiros. Confira o nome e o contacto antes de concluir o registo." },
			{ title: "Verifique a conta quando solicitado", text: "Siga as instruções da própria casa e envie documentos apenas pelo canal oficial e seguro." },
			{ title: "Confirme o método e os dados de pagamento", text: "Veja entidade, referência, limites e eventuais taxas dentro da conta, antes de confirmar qualquer operação." },
			{ title: "Guarde o comprovativo", text: "Acompanhe o movimento no histórico da carteira e contacte o apoio oficial se houver demora." },
		],
		facts: [
			{ title: "Multicaixa", text: "A entidade ElephantBet indicada para Multicaixa é 00266; para BantuBet, 00243. Confirme a referência e o beneficiário na aplicação antes de pagar." },
			{ title: "PremierBet", text: "A entidade Multicaixa deve ser confirmada na conta PremierBet. Não use referências antigas nem informação de terceiros." },
			{ title: "Métodos", text: "A disponibilidade de Unitel Money, AfriMoney, PayPay, voucher, agente ou transferência depende da casa e da conta." },
		],
		tips: ["Use apenas os canais oficiais das casas.", "Defina um limite de gastos antes de qualquer aposta.", "Leia os termos de cada método, sobretudo os limites e tempos de processamento."],
		errors: ["Pagar antes de confirmar a entidade e a referência.", "Usar uma carteira ou número que não corresponde aos dados da conta.", "Partilhar PIN, palavra-passe ou código de confirmação."],
	},
	{
		path: "/comparacao",
		title: "ElephantBet vs PremierBet vs BantuBet em Angola",
		description: "Compare ElephantBet, PremierBet e BantuBet em Angola por métodos de pagamento, experiência, fichas rápidas e cuidados antes de escolher.",
		h1: "ElephantBet vs PremierBet vs BantuBet: comparação",
		intro: "A melhor opção depende dos métodos que consegue usar, da clareza das regras e do apoio disponível. Compare as condições mostradas na sua conta; não existe uma casa ideal para todos.",
		steps: [
			{ title: "Compare os métodos disponíveis", text: "Veja na sua conta se aparecem Multicaixa, Unitel Money, AfriMoney, PayPay, voucher, agente ou transferência." },
			{ title: "Confira as regras de movimentação", text: "Antes de depositar, leia limites, prazos, taxas e requisitos de verificação para depósitos e levantamentos." },
			{ title: "Avalie o apoio e a segurança", text: "Confirme os canais oficiais de suporte e se o nome do beneficiário corresponde à casa." },
		],
		facts: [
			{ title: "ElephantBet", text: "Entidade Multicaixa informada: 00266. A disponibilidade de fichas ou agentes deve ser confirmada na conta e no ponto oficial." },
			{ title: "PremierBet", text: "Confirme a entidade Multicaixa directamente na sua conta. Consulte as regras actuais antes de escolher um método." },
			{ title: "BantuBet", text: "Entidade Multicaixa informada: 00243. Confirme os dados e os métodos activos antes de qualquer pagamento." },
		],
		tips: ["Compare primeiro segurança, suporte e método de levantamento.", "Consulte os termos dentro de cada conta; campanhas e condições mudam.", "Escolha apenas uma opção compatível com os seus limites pessoais."],
		errors: ["Escolher apenas por publicidade ou por um bónus.", "Assumir que limites e métodos são iguais nas três casas.", "Tratar probabilidades ou palpites como garantia de ganho."],
	},
	{
		path: "/criar-conta",
		title: "Como Criar Conta numa Casa de Apostas em Angola",
		description: "Veja como criar uma conta de apostas em Angola com dados correctos, proteger o acesso e preparar a verificação antes de usar pagamentos.",
		h1: "Como criar conta numa casa de apostas em Angola",
		intro: "Para criar uma conta, aceda ao site ou à aplicação oficial da casa escolhida e preencha os dados pedidos. Os campos e a idade mínima devem ser confirmados nos termos oficiais.",
		steps: [
			{ title: "Aceda ao endereço oficial", text: "Evite links recebidos de desconhecidos e confirme o domínio antes de introduzir dados pessoais." },
			{ title: "Preencha os dados reais", text: "Use o seu nome e número de telefone activos. Dados inconsistentes podem impedir a verificação ou um levantamento." },
			{ title: "Confirme o contacto", text: "Introduza o código enviado apenas na página ou aplicação oficial. Nunca o partilhe com outra pessoa." },
			{ title: "Proteja a conta", text: "Crie uma palavra-passe única e active as opções de segurança disponíveis." },
		],
		facts: [
			{ title: "Antes do registo", text: "Leia os termos, a política de privacidade, a idade mínima e as condições de utilização." },
			{ title: "Verificação", text: "A casa pode pedir documentos para confirmar a identidade. Envie-os apenas pelo canal oficial." },
		],
		tips: ["Use um número que controla e mantém activo.", "Guarde os dados de acesso num local seguro.", "Consulte também o guia de verificação e o de métodos de pagamento."],
		errors: ["Criar contas com identidade ou contactos de terceiros.", "Repetir a mesma palavra-passe usada noutros serviços.", "Enviar documentos por mensagens ou perfis não verificados."],
	},
	{
		path: "/verificar-conta",
		title: "Como Verificar a Conta de Apostas em Angola",
		description: "Saiba como preparar a verificação de identidade numa casa de apostas, evitar recusas e proteger os seus documentos e dados em Angola.",
		h1: "Como verificar uma conta de apostas em Angola",
		intro: "A verificação confirma os dados do titular e pode ser necessária para desbloquear funcionalidades ou processar levantamentos. Siga os requisitos apresentados pela casa na sua conta.",
		steps: [
			{ title: "Abra a área de perfil ou verificação", text: "Entre pelo site ou aplicação oficial e leia a lista de documentos aceite pela casa." },
			{ title: "Prepare documentos legíveis", text: "Use imagens completas, sem cortes, reflexos ou alterações; os dados devem coincidir com o registo." },
			{ title: "Envie pelo canal seguro", text: "Carregue os ficheiros na área indicada e não os envie a agentes ou contactos não confirmados." },
			{ title: "Acompanhe o estado", text: "Consulte a conta e o email ou contacto associado. Se houver recusa, leia o motivo e corrija apenas o que foi pedido." },
		],
		facts: [
			{ title: "Correspondência de dados", text: "O nome e os dados do titular devem corresponder aos documentos e ao método financeiro utilizado." },
			{ title: "Prazos", text: "A análise pode variar. A casa deve informar o estado e os passos seguintes pelos seus canais oficiais." },
		],
		tips: ["Fotografe o documento num local bem iluminado.", "Confirme que o documento continua válido.", "Contacte o apoio dentro da conta se o estado não mudar."],
		errors: ["Enviar documentos de outra pessoa.", "Editar ou ocultar informação do documento.", "Criar outra conta para contornar uma verificação pendente."],
	},
	...([
		{
			brand: "ElephantBet", slug: "elephantbet", entity: "00266",
			title: "Como Depositar na ElephantBet em Angola",
			intro: "Para depositar na ElephantBet, inicie a operação na sua conta e use exactamente o método, a entidade e a referência que a aplicação apresentar. A entidade Multicaixa indicada é 00266; confirme-a antes do pagamento.",
		},
		{
			brand: "PremierBet", slug: "premierbet", entity: "a confirmar na conta",
			title: "Como Depositar na PremierBet em Angola",
			intro: "Para depositar na PremierBet, comece pela área de pagamentos da sua conta e siga os dados apresentados nessa sessão. A entidade Multicaixa deve ser confirmada na conta; não use números partilhados por terceiros.",
		},
		{
			brand: "BantuBet", slug: "bantubet", entity: "00243",
			title: "Como Depositar na BantuBet em Angola",
			intro: "Para depositar na BantuBet, escolha um método disponível na sua conta e confirme a referência antes de pagar. A entidade Multicaixa indicada é 00243; verifique sempre o beneficiário no ecrã oficial.",
		},
	].map(({ brand, slug, entity, title, intro }) => ({
		path: `/depositar-${slug}`,
		title: `${title} | Passos e Cuidados`,
		description: `${title}: passos, entidade Multicaixa ${entity}, referência e cuidados antes de confirmar o pagamento.`,
		h1: title,
		intro,
		steps: [
			{ title: "Abra a opção de depósito", text: `Entre na conta oficial ${brand} e escolha o método que aparece disponível para si.` },
			{ title: "Copie os dados da operação", text: `Confirme a entidade ${entity}, referência, valor e nome do beneficiário directamente na conta antes de avançar.` },
			{ title: "Confirme no canal de pagamento", text: "No Multicaixa Express, ATM ou carteira seleccionada, introduza os dados exactamente como foram apresentados." },
			{ title: "Guarde o comprovativo", text: "Confirme a operação, mantenha o comprovativo e consulte o saldo e o histórico na conta." },
		],
		facts: [
			{ title: "Entidade", text: `Multicaixa: ${entity}. A informação da própria conta tem prioridade; pare se os dados não coincidirem.` },
			{ title: "Outros métodos", text: "Unitel Money, AfriMoney, PayPay, voucher, agente ou transferência só devem ser usados se aparecerem como opções activas na conta." },
		],
		tips: ["Confirme a referência em cada depósito; não reutilize dados antigos sem validar.", "Comece apenas com um valor dentro do seu limite.", "Se o saldo não actualizar, guarde o comprovativo e contacte o apoio oficial."],
		errors: ["Transferir para uma entidade sem confirmar o beneficiário.", "Partilhar PIN ou código SMS com quem promete acelerar o crédito.", "Tentar pagar novamente antes de verificar se a primeira operação foi concluída."],
	}))),
	...([
		{ brand: "ElephantBet", slug: "elephantbet" },
		{ brand: "PremierBet", slug: "premierbet" },
		{ brand: "BantuBet", slug: "bantubet" },
	].map(({ brand, slug }) => ({
		path: `/levantar-${slug}`,
		title: `Como Levantar Dinheiro na ${brand} em Angola`,
		description: `Como pedir um levantamento na ${brand}: verificação, método disponível, conferência dos dados e passos para acompanhar a operação em Angola.`,
		h1: `Como levantar dinheiro na ${brand}`,
		intro: `Para levantar na ${brand}, confirme primeiro a identidade e os métodos disponíveis na sua conta. O canal de pagamento, os limites e o prazo podem variar; siga as instruções actuais da casa.`,
		steps: [
			{ title: "Confirme a verificação", text: "Veja se o perfil está aprovado e se não há pedidos de documentos pendentes." },
			{ title: "Escolha um método disponível", text: "Use um método em seu nome e confirme que os dados coincidem com os da conta." },
			{ title: "Revise o pedido", text: "Confira montante, carteira ou conta de destino, eventuais limites e condições antes de confirmar." },
			{ title: "Acompanhe o estado", text: "Consulte o histórico da conta e guarde o número do pedido ou comprovativo." },
		],
		facts: [
			{ title: "Métodos e prazos", text: "As opções activas e o tempo de processamento são indicados pela casa. Não assuma que são iguais para todos." },
			{ title: "Dados do titular", text: "Um nome ou número diferente pode levar a uma validação adicional ou à rejeição do pedido." },
		],
		tips: ["Use uma carteira ou conta de destino em seu nome.", "Resolva a verificação antes de pedir o primeiro levantamento.", "Contacte o apoio oficial com o identificador do pedido se houver atraso."],
		errors: ["Abrir pedidos repetidos enquanto o primeiro está pendente.", "Tentar contornar limites ou requisitos de verificação.", "Partilhar códigos de segurança com supostos agentes."],
	}))),
	{
		path: "/levantamento-recusado",
		title: "Levantamento Recusado: Causas e Como Resolver",
		description: "Veja o que confirmar quando um levantamento é recusado: verificação, dados do titular, método de destino, limites e contacto com o apoio oficial.",
		h1: "Levantamento recusado: o que verificar",
		intro: "Se um levantamento foi recusado, consulte primeiro o motivo indicado no histórico da conta. Corrija apenas os dados pedidos e fale com o apoio oficial se a explicação não for clara.",
		steps: [
			{ title: "Leia o motivo da recusa", text: "Abra o histórico de transacções e registe a mensagem, data e referência do pedido." },
			{ title: "Confirme identidade e titularidade", text: "Verifique se o perfil está aprovado e se o método de destino está em seu nome." },
			{ title: "Revise limites e condições", text: "Consulte os limites e os requisitos indicados pela casa para o método seleccionado." },
			{ title: "Contacte o suporte oficial", text: "Envie o identificador do pedido pelo canal dentro da conta. Nunca envie PIN ou palavra-passe." },
		],
		facts: [
			{ title: "Pendência não é confirmação", text: "Um pedido em análise pode precisar de validação. Evite criar pedidos repetidos até obter resposta." },
			{ title: "Documentos", text: "Se forem solicitados, envie apenas pelo canal de verificação oficial da casa." },
		],
		tips: ["Guarde capturas do estado e os comprovativos.", "Confirme o número da carteira antes de reenviar um pedido.", "Peça ao suporte uma explicação escrita e os próximos passos."],
		errors: ["Pagar uma taxa a terceiros para desbloquear um levantamento.", "Enviar códigos de autenticação ou PIN.", "Criar uma nova conta para evitar a análise."],
	},
	{
		path: "/fichas-rapidas",
		title: "Fichas Rápidas em Angola: Guia para Validar Fichas",
		description: "Guia de ficha rápida em Angola: confirme validade, operador e agente; veja como verificar opções nas contas ElephantBet, PremierBet e BantuBet.",
		h1: "Fichas rápidas: como confirmar antes de pagar",
		intro: "Uma ficha rápida pode permitir preparar uma aposta e pagar num agente participante, quando essa opção está activa. Confirme o operador, o prazo e os detalhes da ficha antes de entregar dinheiro.",
		steps: [
			{ title: "Escolha o operador e os jogos", text: "Use a aplicação ou o canal oficial e reveja todas as selecções antes de gerar a ficha." },
			{ title: "Gere e valide o código", text: "Confira valor, validade, operador e resumo da ficha no ecrã oficial." },
			{ title: "Pague apenas no agente identificado", text: "Confirme que o ponto participa no serviço escolhido e peça comprovativo da transacção." },
			{ title: "Verifique o estado", text: "Consulte a conta ou o canal oficial para confirmar que a ficha foi aceite." },
		],
		facts: [
			{ title: "Zone", text: "A disponibilidade e o nome do serviço variam por casa e localização. Verifique a opção na aplicação e nos canais oficiais." },
			{ title: "BantuBet", text: "Confirme na sua conta BantuBet se a ficha rápida ou o pagamento em agente está disponível; não aplique instruções de outra casa." },
			{ title: "Sem garantia", text: "A validação de uma ficha confirma a operação, não o resultado desportivo." },
		],
		tips: ["Confira o código e o valor antes de pagar.", "Guarde o talão ou comprovativo.", "Peça ajuda ao suporte da casa se o pagamento não for reconhecido."],
		errors: ["Pagar uma ficha expirada ou com dados diferentes.", "Entregar dinheiro a um agente não identificado.", "Partilhar códigos de acesso à conta."],
	},
	{
		path: "/fichas-zone-elephant",
		title: "Fichas Zone ElephantBet: Passos e Cuidados",
		description: "Guia de conferência para fichas rápidas ElephantBet Zone: validar o código, o valor, o agente e o estado antes e depois do pagamento.",
		h1: "Fichas rápidas ElephantBet Zone",
		intro: "Se a opção Zone estiver activa na sua conta, prepare a ficha no canal oficial e confirme no próprio ecrã onde e como pode pagar. A rede e as condições podem mudar.",
		steps: [
			{ title: "Prepare a ficha na conta oficial", text: "Revise jogos, selecções, montante e validade antes de gerar o código." },
			{ title: "Confirme o ponto de pagamento", text: "Use apenas um agente indicado pela ElephantBet e confirme que aceita aquela ficha." },
			{ title: "Pague e guarde o recibo", text: "Confira o total antes de entregar dinheiro e peça comprovativo." },
			{ title: "Valide a aceitação", text: "Consulte o estado da ficha na conta ou peça apoio pelos canais oficiais." },
		],
		facts: [
			{ title: "Entidade Multicaixa", text: "Para pagamentos Multicaixa da ElephantBet, a entidade informada é 00266. A ficha Zone é um fluxo diferente; siga as instruções apresentadas." },
			{ title: "Agentes", text: "Confirme o ponto de atendimento e as regras directamente na conta ou nos canais oficiais." },
		],
		tips: ["Faça uma captura do resumo da ficha antes de sair da aplicação.", "Confirme a validade do código.", "Não aceite ajuda que peça o seu PIN."],
		errors: ["Confundir a referência Multicaixa com o código de uma ficha.", "Pagar sem confirmar o nome do operador.", "Não guardar o comprovativo."],
	},
	{
		path: "/fichas-zone-premier",
		title: "Fichas Rápidas PremierBet Zone: Como Confirmar",
		description: "Veja como rever uma ficha rápida PremierBet, confirmar se o agente e o serviço estão activos e guardar comprovativo do pagamento.",
		h1: "Fichas rápidas PremierBet Zone",
		intro: "Use a ficha rápida apenas se o serviço estiver disponível na sua conta PremierBet. Confirme as regras, o local de pagamento, a validade e a aceitação antes de concluir.",
		steps: [
			{ title: "Revise o boletim", text: "Confira cada selecção, o montante e as condições mostradas antes de gerar a ficha." },
			{ title: "Confirme o serviço e o agente", text: "Valide na conta PremierBet se o ponto escolhido aceita aquele tipo de ficha." },
			{ title: "Pague e guarde o comprovativo", text: "Confirme o valor e solicite um recibo identificável." },
			{ title: "Consulte o estado", text: "Verifique a aceitação no histórico da conta ou peça apoio ao suporte oficial." },
		],
		facts: [
			{ title: "Dados Multicaixa", text: "A entidade Multicaixa da PremierBet deve ser confirmada na conta. Não use a entidade de outra casa." },
			{ title: "Condições", text: "Regras, validade e locais participantes podem mudar; confira antes de se deslocar." },
		],
		tips: ["Guarde o código e o recibo até a ficha aparecer na conta.", "Use apenas canais e agentes identificados pela casa.", "Contacte o apoio oficial se a ficha continuar sem estado."],
		errors: ["Assumir que o fluxo Zone é igual em todas as casas.", "Usar uma entidade de pagamento copiada de uma página antiga.", "Entregar códigos de segurança ao agente."],
	},
	{
		path: "/metodos-pagamento",
		title: "Métodos de Pagamento nas Casas de Apostas Angola",
		description: "Compare métodos de pagamento em Angola: Multicaixa, Unitel Money, AfriMoney, PayPay, voucher, agente e transferência bancária.",
		h1: "Métodos de pagamento: o que confirmar",
		intro: "As casas podem disponibilizar diferentes formas de depósito e levantamento. A lista activa, os limites e as taxas devem ser consultados na conta antes de iniciar uma operação.",
		steps: [
			{ title: "Abra a carteira da sua conta", text: "Veja as opções disponíveis para depósito e levantamento; podem não ser as mesmas." },
			{ title: "Compare custo e prazo", text: "Leia limites, eventuais taxas, tempo estimado e requisitos de titularidade." },
			{ title: "Confirme os dados do beneficiário", text: "Use os dados indicados na própria sessão e confirme o nome antes de autorizar." },
			{ title: "Guarde a confirmação", text: "Mantenha o comprovativo e consulte o histórico de transacções." },
		],
		facts: [
			{ title: "Multicaixa", text: "ElephantBet: entidade indicada 00266. BantuBet: 00243. PremierBet: entidade a confirmar na conta." },
			{ title: "Carteiras e outros canais", text: "Unitel Money, AfriMoney, PayPay, voucher, agente e transferência dependem da disponibilidade da casa." },
		],
		tips: ["Escolha um método em seu nome.", "Faça primeiro uma operação de valor que possa perder, sem comprometer despesas essenciais.", "Confirme a operação na conta e no canal financeiro."],
		errors: ["Assumir que um método funciona para todas as casas.", "Ignorar taxas, limites ou requisitos de titularidade.", "Partilhar dados de autenticação para receber ajuda."],
	},
	{
		path: "/unitel-money",
		title: "Unitel Money: Depósitos e Levantamentos em Angola",
		description: "Guia prático de Unitel Money para pagamentos: confirme disponibilidade, número, titularidade e estado da operação na aplicação da casa.",
		h1: "Unitel Money: como confirmar um pagamento",
		intro: "Se Unitel Money estiver disponível na sua conta, inicie o pagamento pela opção apresentada pela casa e confirme o número e o montante no canal oficial antes de autorizar.",
		steps: [
			{ title: "Seleccione Unitel Money na conta", text: "Confirme se está a fazer um depósito ou levantamento e leia as instruções específicas." },
			{ title: "Revise o número e o valor", text: "Confira o número associado à carteira, a titularidade e o montante." },
			{ title: "Autorize no canal oficial", text: "Confirme a operação na aplicação ou menu oficial da carteira, sem partilhar o PIN." },
			{ title: "Acompanhe o movimento", text: "Guarde a referência da operação e consulte o histórico dos dois serviços." },
		],
		facts: [
			{ title: "Disponibilidade", text: "Nem todas as contas ou operações mostram os mesmos métodos. A opção visível na sua conta é a referência." },
			{ title: "Titularidade", text: "Use dados em seu nome e contacte o suporte se o número não for reconhecido." },
		],
		tips: ["Verifique o valor antes de confirmar no telemóvel.", "Não autorize notificações de pagamento que não iniciou.", "Guarde a referência até o saldo ser actualizado."],
		errors: ["Confirmar um pedido inesperado.", "Partilhar PIN, código SMS ou palavra-passe.", "Repetir o pagamento sem verificar se o primeiro foi concluído."],
	},
	{
		path: "/limites-depositos",
		title: "Limites de Depósito nas Casas de Apostas Angola",
		description: "Saiba onde confirmar limites mínimos e máximos de depósito e levantamento, taxas e requisitos antes de movimentar dinheiro em Angola.",
		h1: "Limites de depósito: onde confirmar os valores",
		intro: "Os limites mínimos e máximos variam por casa, método e estado da conta. Consulte o valor apresentado na carteira antes de iniciar a operação; não confie em tabelas antigas.",
		steps: [
			{ title: "Escolha o método", text: "Abra a área de pagamentos e seleccione o canal que pretende usar." },
			{ title: "Leia os limites no ecrã", text: "Confirme o mínimo, máximo, taxas e eventuais requisitos exibidos para aquela operação." },
			{ title: "Confira o valor autorizado", text: "Verifique que o montante está dentro do limite da carteira e do seu orçamento." },
			{ title: "Guarde a confirmação", text: "Mantenha o comprovativo e o identificador da transacção." },
		],
		facts: [
			{ title: "Variação", text: "Os limites podem depender do método, da verificação e de alterações de serviço." },
			{ title: "Sem valores permanentes", text: "Se um limite não estiver claro, confirme-o com a casa antes de transferir fundos." },
		],
		tips: ["Consulte o limite de depósito e o de levantamento separadamente.", "Inclua possíveis custos do canal no planeamento.", "Nunca aumente o valor para tentar recuperar perdas."],
		errors: ["Usar valores de uma publicação antiga como regra actual.", "Ignorar o limite diário da carteira ou do banco.", "Depositar dinheiro reservado para necessidades essenciais."],
	},
	{
		path: "/como-levantar",
		title: "Como Levantar Dinheiro nas Casas de Apostas Angola",
		description: "Passos gerais para pedir um levantamento em Angola: verificar a conta, escolher método elegível, confirmar titularidade e acompanhar o pedido.",
		h1: "Como levantar dinheiro de forma segura",
		intro: "O levantamento é solicitado na carteira da casa e depende de verificação, método elegível e dados correctos. Consulte as condições actuais antes de enviar o pedido.",
		steps: [
			{ title: "Verifique o estado da conta", text: "Conclua os pedidos de identidade que apareçam na sua área de perfil." },
			{ title: "Escolha o método de destino", text: "Confirme que o método está disponível para levantamento e pertence ao titular da conta." },
			{ title: "Revise montante e dados", text: "Confira limites, eventuais taxas e número ou conta de destino antes de confirmar." },
			{ title: "Acompanhe no histórico", text: "Guarde o identificador e consulte o estado. Se houver recusa, siga o motivo apresentado." },
		],
		facts: [
			{ title: "Prazos", text: "O tempo depende da casa, do método e de validações. Use a estimativa apresentada pela própria conta." },
			{ title: "Ajuda", text: "Para um pedido pendente ou recusado, contacte o suporte oficial com o identificador da transacção." },
		],
		tips: ["Confirme os dados antes de cada pedido.", "Use canais oficiais e mantenha os comprovativos.", "Veja também os guias de levantamento de cada casa."],
		errors: ["Pedir o levantamento para uma carteira de outra pessoa.", "Pagar a um intermediário para acelerar uma operação.", "Partilhar códigos de autenticação."],
	},
];

const mainPages = [
	{
		path: "/",
		title: "Palpites de Hoje e Fichas Rápidas em Angola",
		description: "Palpites grátis, palpites de hoje e resultados dos jogos em Angola. Guias de fichas rápidas ElephantBet, PremierBet e BantuBet.",
		h1: "Palpites de futebol grátis e guias práticos em Angola",
		intro: "Acompanhe palpites de futebol, jogos de hoje e resultados com informação clara. O Soccer-Palpites também reúne guias práticos sobre contas e pagamentos nas casas usadas em Angola.",
	},
	{
		path: "/hoje",
		title: "Palpites de Hoje e Jogos de Futebol | Soccer-Palpites",
		description: "Veja palpites de hoje e jogos de futebol com análise gratuita. Consulte os confrontos publicados, o prognóstico e os resultados em Angola.",
		h1: "Palpites de hoje e jogos de futebol",
		intro: "Consulte os jogos de hoje e os palpites de futebol publicados para cada confronto. Cada análise é informativa; confirme os dados do jogo e não trate prognósticos como garantia.",
	},
	{
		path: "/amanha",
		title: "Palpites de Amanhã e Próximos Jogos | Angola",
		description: "Consulte os palpites de amanhã e os próximos jogos de futebol. As análises são gratuitas e cada confronto publicado tem página própria.",
		h1: "Palpites de amanhã e próximos jogos",
		intro: "Veja os jogos e prognósticos preparados para amanhã. A lista só apresenta partidas publicadas; horários e informações podem ser actualizados antes do início.",
	},
	{
		path: "/resultados",
		title: "Resultados de Palpites de Futebol | Soccer-Palpites",
		description: "Consulte os resultados dos palpites de futebol e o histórico publicado. Veja o desfecho confirmado de cada confronto e abra a análise original.",
		h1: "Resultados dos palpites de futebol",
		intro: "Esta página reúne os resultados confirmados dos palpites publicados. Cada confronto apresenta o desfecho registado e uma ligação para a análise original.",
	},
];

export const editorialMatches = matchData as EditorialMatch[];

const guideLinks = guides.map(({ path, h1 }) => ({ path, label: h1 }));

export function getSeoPaths() {
	return [...mainPages.map(({ path }) => path), ...guideLinks.map(({ path }) => path), ...editorialMatches.map(({ slug }) => `/palpite/${slug}`)];
}

export function getSeoPage(path: string) {
	const main = mainPages.find((page) => page.path === path);
	if (main) return { ...main, kind: "main" as const };
	const guide = guides.find((page) => page.path === path);
	if (guide) return { ...guide, kind: "guide" as const };
	const match = editorialMatches.find((page) => `/palpite/${page.slug}` === path);
	if (match) {
		return {
			kind: "match" as const,
			path,
			title: matchTitle(match.timeA, match.timeB),
			description: `Palpite de futebol para ${match.timeA} vs ${match.timeB}: jogos de hoje, análise do confronto, mercado e prognóstico. Conteúdo informativo.`,
			h1: `Palpite ${match.timeA} vs ${match.timeB} – Análise e Prognóstico`,
			match,
		};
	}
	return undefined;
}

export function seoMetadata(path: string) {
	const page = getSeoPage(path);
	if (!page) return undefined;
	const shortTitle = page.title.replace(/(?: em Angola| \| Angola)$/, "");
	const title = page.kind === "match" ? matchTitle(page.match.timeA, page.match.timeB)
		: page.title.length >= 50 ? page.title
			: `${shortTitle}${shortTitle === page.title ? " | Angola" : " | Soccer-Palpites"}`;
	const description = descriptionLength(page.description);
	return {
		title,
		description,
		canonical: `${siteOrigin}${page.path}`,
		faq: page.kind === "guide" ? faqForGuide(page) : undefined,
	};
}

function faqForGuide(guide: Guide) {
	return [
		{ question: `Como funciona: ${guide.h1.toLocaleLowerCase("pt-AO")}?`, answer: guide.intro },
		{ question: "Onde confirmo os valores e as regras actuais?", answer: "Consulte a sua conta e os canais oficiais da casa antes de iniciar uma operação. Métodos, limites e prazos podem mudar." },
		{ question: "O que fazer se uma operação ficar pendente?", answer: "Guarde o comprovativo, verifique o histórico e contacte o apoio oficial com a referência. Não partilhe PIN, palavra-passe ou códigos de segurança." },
	];
}

function SeoHead({ path }: { path: string }) {
	const metadata = useMemo(() => seoMetadata(path), [path]);
	useEffect(() => {
		if (!metadata) return;
		document.title = metadata.title;
		const setMeta = (selector: string, attribute: "name" | "property", key: string, value: string) => {
			let element = document.head.querySelector<HTMLMetaElement>(selector);
			if (!element) {
				element = document.createElement("meta");
				element.setAttribute(attribute, key);
				document.head.append(element);
			}
			element.content = value;
		};
		setMeta('meta[name="description"]', "name", "description", metadata.description);
		setMeta('meta[name="robots"]', "name", "robots", "index, follow, max-snippet:-1, max-image-preview:large");
		setMeta('meta[property="og:type"]', "property", "og:type", "website");
		setMeta('meta[property="og:locale"]', "property", "og:locale", "pt_AO");
		setMeta('meta[property="og:site_name"]', "property", "og:site_name", "Soccer-Palpites");
		setMeta('meta[property="og:title"]', "property", "og:title", metadata.title);
		setMeta('meta[property="og:description"]', "property", "og:description", metadata.description);
		setMeta('meta[property="og:url"]', "property", "og:url", metadata.canonical);
		setMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary");
		setMeta('meta[name="twitter:title"]', "name", "twitter:title", metadata.title);
		setMeta('meta[name="twitter:description"]', "name", "twitter:description", metadata.description);
		let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
		if (!canonical) {
			canonical = document.createElement("link");
			canonical.rel = "canonical";
			document.head.append(canonical);
		}
		canonical.href = metadata.canonical;
		for (const language of ["pt-AO", "x-default"]) {
			let alternate = document.head.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${language}"]`);
			if (!alternate) {
				alternate = document.createElement("link");
				alternate.rel = "alternate";
				alternate.hreflang = language;
				document.head.append(alternate);
			}
			alternate.href = metadata.canonical;
		}
		document.head.querySelector("#faq-schema")?.remove();
		if (metadata.faq) {
			const schema = document.createElement("script");
			schema.id = "faq-schema";
			schema.type = "application/ld+json";
			schema.textContent = JSON.stringify({
				"@context": "https://schema.org",
				"@type": "FAQPage",
				mainEntity: metadata.faq.map(({ question, answer }) => ({
					"@type": "Question",
					name: question,
					acceptedAnswer: { "@type": "Answer", text: answer },
				})),
			});
			document.head.append(schema);
		}
	}, [metadata]);
	return null;
}

function Header() {
	return (
		<>
			<header className="seo-header">
				<Link to="/" className="seo-brand" aria-label="Soccer-Palpites, início">
					<span className="seo-brand-mark" aria-hidden="true">⚽</span>
					<span className="seo-brand-copy"><strong>SOCCER-PALPITES</strong><small>Futebol em Angola</small></span>
					<span className="seo-free-badge">100% grátis</span>
				</Link>
			</header>
			<AdSpace />
		</>
	);
}

export function AdSpace() {
	return (
		<aside className="seo-ad" aria-label="Espaço publicitário">
			<script dangerouslySetInnerHTML={{ __html: "(function(s){s.dataset.zone='12217647',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))" }} />
		</aside>
	);
}

function BottomNav({ todayCount, tomorrowCount, path }: { todayCount: number | null; tomorrowCount: number | null; path: string }) {
	const renderCount = (count: number | null) => count === null ? "" : count;
	return (
		<nav className="seo-bottom-nav" aria-label="Navegação inferior">
			<Link to="/" className={`seo-bottom-link${path === "/" ? " active" : ""}`}><span className="seo-bottom-icon" aria-hidden="true"><span>⌂</span></span><span className="seo-bottom-label">Início</span></Link>
			<Link to="/hoje" className={`seo-bottom-link${path === "/hoje" ? " active" : ""}`} data-count="today"><span className="seo-bottom-icon"><span aria-hidden="true">⚽</span><b className="seo-bottom-count">{renderCount(todayCount)}</b></span><span className="seo-bottom-label">Palpites hoje</span></Link>
			<Link to="/amanha" className={`seo-bottom-link${path === "/amanha" ? " active" : ""}`} data-count="tomorrow"><span className="seo-bottom-icon"><span aria-hidden="true">▦</span><b className="seo-bottom-count">{renderCount(tomorrowCount)}</b></span><span className="seo-bottom-label">Palpites amanhã</span></Link>
			<Link to="/resultados" className={`seo-bottom-link${path === "/resultados" ? " active" : ""}`}><span className="seo-bottom-icon" aria-hidden="true"><span>✓</span></span><span className="seo-bottom-label">Resultados</span></Link>
			<a href="https://uplcm.com/4/12217803" className="seo-direct" aria-label="Abrir Direct Link" title="Direct Link" target="_blank" rel="noopener noreferrer">→</a>
		</nav>
	);
}

function MatchCard({ match }: { match: EditorialMatch }) {
	return (
		<article className="seo-match-card">
			<div className="seo-match-top">
				<span className="seo-match-league">{match.liga}</span>
				<time>{match.dataHora}</time>
			</div>
			<h2><Link to={`/palpite/${match.slug}`}><span>{match.timeA}</span><em>VS</em><span>{match.timeB}</span></Link></h2>
			<div className="seo-pick-row">
				<div><small>PALPITE</small><strong>{match.mercado}</strong></div>
				<div className="seo-odd"><small>ODD</small><strong>{match.odd.toFixed(2)}</strong></div>
			</div>
			{match.resultado && <p className="seo-result"><strong>Resultado:</strong> {match.resultado}</p>}
			<p className="seo-match-analysis">{match.analise}</p>
			<Link className="seo-card-link" to={`/palpite/${match.slug}`}>Abrir análise completa <span aria-hidden="true">→</span></Link>
		</article>
	);
}

const slugify = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function cleanTipPaths(tips: Tip[]) {
	const baseCounts = new Map<string, number>();
	for (const tip of tips) {
		const base = slugify(`${tip.home_team}-vs-${tip.away_team}`) || "jogo";
		baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
	}
	return new Map(tips.map((tip) => {
		const base = slugify(`${tip.home_team}-vs-${tip.away_team}`) || "jogo";
		const path = (baseCounts.get(base) ?? 0) > 1 ? `/palpite/${base}-${slugify(tip.match_date)}` : `/palpite/${base}`;
		return [tip.id, path];
	}));
}

function SupabaseMatch({ tip, showResult = false, tipPath }: { tip: Tip; showResult?: boolean; tipPath: string }) {
	return (
		<article className="seo-match-card">
			<div className="seo-match-top">
				<span className="seo-match-league">{tip.league}</span>
				<time>{tip.match_date} · {tip.kickoff.slice(0, 5)}</time>
			</div>
			<h2><a href={tipPath}><span>{tip.home_team}</span><em>VS</em><span>{tip.away_team}</span></a></h2>
			<div className="seo-pick-row">
				<div><small>PALPITE</small><strong className="seo-pick-text">{tip.pick}</strong></div>
				{showResult ? (
					<div className={`seo-outcome ${tip.result}`}><small>RESULTADO</small><strong>{tip.result === "won" ? "Acertou" : "Falhou"}{tip.score ? ` · ${tip.score}` : ""}</strong></div>
				) : (
					<div className="seo-odd"><small>ODD</small><strong>{tip.odds.toFixed(2)}</strong></div>
				)}
			</div>
			{tip.analysis && <p className="seo-match-analysis">{tip.analysis}</p>}
			<a className="seo-card-link" href={tipPath}>Abrir análise completa <span aria-hidden="true">→</span></a>
		</article>
	);
}

function GuidePage({ guide }: { guide: Guide }) {
	const faqs = faqForGuide(guide);
	return (
		<article className="seo-article">
			<p className="seo-breadcrumb"><Link to="/">Início</Link> / <Link to="/guia-completo">Guias</Link> / {guide.h1}</p>
			<h1>{guide.h1}</h1>
			<p className="seo-lead">{guide.intro}</p>
			<h2>Passos práticos</h2>
			<ol className="seo-steps">{guide.steps.map((step) => <li key={step.title}><strong>{step.title}</strong><p>{step.text}</p></li>)}</ol>
			<h2>Informações a confirmar</h2>
			<div className="seo-facts">{guide.facts.map((fact) => <section key={fact.title}><h3>{fact.title}</h3><p>{fact.text}</p></section>)}</div>
			<h2>Dicas úteis</h2>
			<ul>{guide.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
			<h2>Erros comuns a evitar</h2>
			<ul>{guide.errors.map((error) => <li key={error}>{error}</li>)}</ul>
			<h2>Perguntas frequentes</h2>
			<div className="seo-faq">{faqs.map((faq) => <section key={faq.question}><h3>{faq.question}</h3><p>{faq.answer}</p></section>)}</div>
			<section className="seo-related">
				<h2>Continuar a leitura</h2>
				<Link to="/depositar-elephantbet">Como depositar na ElephantBet</Link>
				<Link to="/como-levantar">Como levantar dinheiro</Link>
				<Link to="/verificar-conta">Verificação de conta</Link>
				<Link to="/comparacao">Comparar as casas</Link>
			</section>
		</article>
	);
}

function GamePage({ match }: { match: EditorialMatch }) {
	return (
		<article className="seo-article">
			<p className="seo-breadcrumb"><Link to="/">Início</Link> / <Link to="/hoje">Palpites de hoje</Link> / {match.timeA} vs {match.timeB}</p>
			<h1>Palpite {match.timeA} vs {match.timeB} – Análise e Prognóstico</h1>
			<div className="seo-game-summary">
				<p><strong>Liga:</strong> {match.liga}</p><p><strong>Data e hora:</strong> {match.dataHora} (hora de Angola)</p>
				<p><strong>Palpite:</strong> {match.mercado}</p><p><strong>Odd indicativa:</strong> {match.odd.toFixed(2)} (verifique na casa)</p>
			</div>
			<h2>Análise do confronto</h2><p>{match.analise}</p>
			<h2>Porque este palpite?</h2>
			<p>O prognóstico considera o mercado indicado e a informação editorial disponível no momento da publicação. Confirme escalações, contexto do jogo e cotações antes de tomar qualquer decisão; uma odd pode mudar e não representa probabilidade garantida.</p>
			<h2>Onde consultar métodos de pagamento</h2>
			<p>Se já usa uma casa de apostas, confira sempre os dados na sua conta antes de uma operação.</p>
			<div className="seo-related"><Link to="/depositar-elephantbet">Depósitos ElephantBet</Link><Link to="/depositar-premierbet">Depósitos PremierBet</Link><Link to="/depositar-bantubet">Depósitos BantuBet</Link></div>
			<h2>Resultado</h2><p>{match.resultado ?? "Pendente de actualização após o jogo. O resultado será revisto com base no desfecho confirmado da partida."}</p>
			<p><Link to="/hoje">Ver palpites de hoje</Link> · <Link to="/resultados">Consultar resultados publicados</Link></p>
			<p className="seo-disclaimer">Conteúdo apenas informativo. Não há garantia de resultado; aposte apenas se tiver idade legal e dentro dos seus limites.</p>
		</article>
	);
}

function Footer() {
	return (
		<footer className="seo-footer">
			<div className="seo-footer-main">
				<div className="seo-footer-brand"><strong>SOCCER-PALPITES</strong><p>Futebol, palpites grátis e guias práticos para Angola.</p></div>
				<nav aria-label="Guias">
					<strong>Guias práticos</strong>
					<Link to="/guia-completo">Guia completo</Link>
					<Link to="/comparacao">Comparação das casas</Link>
					<Link to="/unitel-money">Unitel Money</Link>
					<Link to="/metodos-pagamento">Métodos de pagamento</Link>
				</nav>
				<nav aria-label="Informações">
					<strong>Informações</strong>
					<Link to="/sobre-nos">Sobre nós</Link>
					<Link to="/termos-de-uso">Termos de uso</Link>
					<a href="/admin">Área do administrador</a>
				</nav>
			</div>
			<p className="seo-disclaimer">Não somos uma casa de apostas nem aceitamos apostas ou pagamentos. Os prognósticos são informativos e não garantem ganhos. Jogue com responsabilidade e respeite a idade legal.</p>
			<p className="seo-footer-bottom">© {new Date().getFullYear()} Soccer-Palpites · Conteúdo gratuito e informativo</p>
		</footer>
	);
}

function ListPage({ page, loading, loadError, tips, editorialMatches, showResults, tipPaths }: {
	page: string;
	loading: boolean;
	loadError: string;
	tips: Tip[];
	editorialMatches: EditorialMatch[];
	showResults: boolean;
	tipPaths: Map<string, string>;
}) {
	const heading = page === "/hoje" ? "Palpites de hoje" : page === "/amanha" ? "Palpites de amanhã" : "Resultados publicados";
	const eyebrow = page === "/hoje" ? "JOGOS DE HOJE · ANGOLA" : page === "/amanha" ? "PRÓXIMOS JOGOS · ANGOLA" : "HISTÓRICO DE PALPITES";
	const total = tips.length + editorialMatches.length;

	return (
		<>
			<section className="seo-hero seo-list-hero">
				<p className="seo-eyebrow">{eyebrow}</p>
				<h1>{heading}</h1>
			</section>
			<section className="seo-section seo-list-section">
				<div className="seo-list-heading">
					<h2>{page === "/resultados" ? "Resultados dos jogos publicados" : "Confrontos publicados"}</h2>
					<span className="seo-list-count">{loading ? "…" : total} {total === 1 ? "jogo" : "jogos"}</span>
				</div>
				{loading ? <p role="status">A carregar palpites publicados…</p> : loadError ? <p role="alert" className="seo-error">{loadError}</p> : total ? (
					<div className="seo-match-list">
						{tips.map((tip) => <SupabaseMatch key={tip.id} tip={tip} showResult={showResults} tipPath={tipPaths.get(tip.id) ?? `/palpite/${slugify(`${tip.home_team}-vs-${tip.away_team}`)}`} />)}
						{editorialMatches.map((item) => <MatchCard key={item.slug} match={item} />)}
					</div>
				) : <p className="seo-empty">{page === "/resultados" ? "Ainda não há resultados confirmados." : "Ainda não há jogos publicados para esta data."}</p>}
			</section>
		</>
	);
}

export default function SeoSite({ path }: { path: string }) {
	const page = getSeoPage(path);
	const [tips, setTips] = useState<Tip[]>([]);
	const [loading, setLoading] = useState(["/hoje", "/amanha", "/resultados"].includes(path));
	const [loadError, setLoadError] = useState("");
	const todayDate = useMemo(() => angolaDate(), []);
	const tomorrowDate = useMemo(() => angolaDate(1), []);
	const [counts, setCounts] = useState({
		today: supabase ? null : editorialMatches.filter((tip) => tip.dataHora.startsWith(todayDate)).length,
		tomorrow: supabase ? null : editorialMatches.filter((tip) => tip.dataHora.startsWith(tomorrowDate)).length,
	});
	const [countError, setCountError] = useState("");
	const dateOffset = path === "/amanha" ? 1 : 0;
	const localDate = useMemo(() => angolaDate(dateOffset), [dateOffset]);

	useEffect(() => {
		if (!["/hoje", "/amanha", "/resultados"].includes(path)) return;
		let active = true;
		const load = async () => {
			if (!supabase) {
				setLoading(false);
				return;
			}
			setLoading(true);
			setLoadError("");
			try {
				let query = supabase.from("tips").select("*").eq("published", true);
				query = path === "/resultados"
					? query.neq("result", "pending").order("match_date", { ascending: false }).order("kickoff", { ascending: false })
					: query.eq("match_date", localDate).order("kickoff", { ascending: true });
				const { data, error } = await query;
				if (!active) return;
				if (error) setLoadError(`Não foi possível carregar os palpites: ${error.message}`);
				else setTips(data ?? []);
			} catch (error) {
				if (active) setLoadError(error instanceof Error ? error.message : "Não foi possível carregar os palpites.");
			} finally {
				if (active) setLoading(false);
			}
		};
		void load();
		return () => { active = false; };
	}, [localDate, path]);

	useEffect(() => {
		const client = supabase;
		if (!client) return;
		let active = true;
		const loadCounts = async () => {
			try {
				const { data, error } = await client.from("tips").select("match_date").eq("published", true).in("match_date", [todayDate, tomorrowDate]);
				if (!active) return;
				if (error) setCountError(`Não foi possível actualizar as contagens: ${error.message}`);
				else {
					const rows = data ?? [];
					setCounts({
						today: rows.filter((tip) => tip.match_date === todayDate).length + editorialMatches.filter((tip) => tip.dataHora.startsWith(todayDate)).length,
						tomorrow: rows.filter((tip) => tip.match_date === tomorrowDate).length + editorialMatches.filter((tip) => tip.dataHora.startsWith(tomorrowDate)).length,
					});
				}
			} catch (error) {
				if (active) setCountError(error instanceof Error ? error.message : "Não foi possível actualizar as contagens.");
			}
		};
		void loadCounts();
		return () => { active = false; };
	}, [todayDate, tomorrowDate]);

	const todayCount = counts.today;
	const tomorrowCount = counts.tomorrow;

	if (!page) return null;
	const match = page.kind === "match" ? page.match : undefined;
	const guide = page.kind === "guide" ? page : undefined;
	const intro = "intro" in page ? page.intro : "";
	const todayEditorial = editorialMatches.filter((item) => item.dataHora.startsWith(todayDate));
	const tomorrowEditorial = editorialMatches.filter((item) => item.dataHora.startsWith(tomorrowDate));
	const editorialResults = editorialMatches.filter((item) => item.resultado && !/^pendente$/i.test(item.resultado));
	const isListPage = ["/hoje", "/amanha", "/resultados"].includes(path);
	const isResults = path === "/resultados";
	const editorialPageMatches = path === "/hoje" ? todayEditorial : path === "/amanha" ? tomorrowEditorial : editorialResults;
	const tipPaths = cleanTipPaths(tips);

	return (
		<div className="seo-site">
			<SeoHead path={path} />
			<Header />
			<main className="seo-main">
				{countError && <p className="seo-error" role="alert">{countError}</p>}
				{guide ? <GuidePage guide={guide} /> : match ? <GamePage match={match} /> : (
					isListPage ? <ListPage
						page={path}
						loading={loading}
						loadError={loadError}
						tips={tips}
						editorialMatches={editorialPageMatches}
						showResults={isResults}
						tipPaths={tipPaths}
					/> : <>
						<section className="seo-home-intro">
							<p className="seo-eyebrow">SOCCERPALPITES · FUTEBOL EM ANGOLA · 100% GRÁTIS</p>
							<h1>{page.h1}</h1>
							<p>{intro}</p>
							<div className="seo-home-actions"><Link className="seo-home-primary" to="/hoje">Ver palpites de hoje <span aria-hidden="true">→</span></Link><Link className="seo-home-secondary" to="/guia-completo">Explorar guias práticos</Link></div>
							<div className="seo-home-highlights"><span>Análises gratuitas</span><span>Jogos de hoje e amanhã</span><span>Guias para Angola</span></div>
						</section>
						<section className="seo-section seo-home-destinations"><h2>Palpites de hoje, jogos e resultados</h2><p>Acompanhe os jogos de hoje, prepare-se para amanhã e consulte resultados dos jogos com análise em português de Angola.</p><div className="seo-quick-links"><Link to="/hoje">Palpites de hoje <span>Confrontos e prognósticos publicados</span></Link><Link to="/amanha">Jogos de amanhã <span>Veja os próximos palpites</span></Link><Link to="/resultados">Resultados dos jogos <span>Histórico dos palpites publicados</span></Link></div></section>
						<section className="seo-section seo-keyword-hub"><h2>Fichas rápidas e guias para apostar em Angola</h2><p>Procura uma ficha rápida ou quer saber como confirmar pagamentos? Consulte instruções práticas e confirme sempre a disponibilidade, os limites e os dados na conta oficial.</p><div className="seo-guide-grid">
							<Link to="/fichas-rapidas">Ficha rápida: guia geral em Angola<span>Como validar operador, código e pagamento</span></Link>
							<Link to="/fichas-zone-elephant">Fichas rápidas ElephantBet<span>Passos e cuidados com a opção Zone</span></Link>
							<Link to="/fichas-zone-premier">Fichas rápidas PremierBet<span>Confirme o serviço e o agente participante</span></Link>
							<Link to="/fichas-rapidas">Fichas rápidas BantuBet<span>Como confirmar as opções disponíveis na conta</span></Link>
						</div><p>Se pesquisou “bater ficha BeSoccer”, use esta página para encontrar análises independentes de futebol. Soccer-Palpites não é afiliado ao BeSoccer nem recebe apostas ou pagamentos.</p></section>
						<section className="seo-section seo-home-guides"><h2>Mais guias práticos: contas e pagamentos</h2><p>Veja como criar e verificar uma conta, comparar casas e consultar métodos como Multicaixa e Unitel Money. Os nomes, limites e referências podem mudar; confirme os dados na aplicação.</p><div className="seo-guide-grid">
							{guideLinks.filter((item) => !item.path.startsWith("/fichas")).slice(0, 6).map((item) => <Link key={item.path} to={item.path}>{item.label}<span>Guia passo a passo</span></Link>)}
						</div><Link className="seo-text-link" to="/guia-completo">Ver todos os guias para Angola</Link></section>
						<section className="seo-section seo-note"><h2>Palpites informativos e jogo responsável</h2><p>Um palpite de futebol é uma análise, não uma certeza. Não aposte dinheiro essencial, respeite a idade mínima e consulte as regras aplicáveis em Angola.</p><Link to="/comparacao">Comparar ElephantBet, PremierBet e BantuBet</Link></section>
					</>
				)}
			</main>
			{!isListPage && <Footer />}
			<BottomNav todayCount={todayCount} tomorrowCount={tomorrowCount} path={path} />
		</div>
	);
}

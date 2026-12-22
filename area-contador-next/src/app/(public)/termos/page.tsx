import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { WhatsAppHexx } from "@/components/whatsapp-hexx";
import { HEXX_WHATSAPP_VISIVEL, OLA_EMAIL } from "@/lib/contato";
import styles from "../legal.module.css";

export const metadata = {
  title: "Termos de Uso",
  alternates: { canonical: "https://www.olacontador.com.br/termos" },
  description: "Condições de uso da plataforma Olá, Contador: contratação, pagamento, cancelamento, responsabilidades e limites do serviço.",
};

export default function TermosPage() {
  return (
    <>
      <SiteHeader />
      <main className="public-shell">
        <div className={styles.wrap}>
          <h1>Termos de Uso</h1>
          <p className={styles.atualizado}>Última atualização: 22 de dezembro de 2026</p>

          <p>
            Estes termos regulam o uso da plataforma <strong>Olá, Contador</strong>, operada pela{" "}
            <strong>HEXX SERVIÇOS DIGITAIS LTDA</strong>, CNPJ nº 62.414.421/0001-16. Ao criar uma conta ou
            contratar um atendimento, você concorda com o que está aqui.
          </p>

          <h2>1. O que é o serviço</h2>
          <p>
            O Olá, Contador é uma plataforma de atendimento contábil on-line. A conversa inicial para entender o seu
            caso é <strong>gratuita</strong> e acontece pelo WhatsApp, antes do pagamento, sem horário marcado: a Clara,
            assistente virtual, responde na hora e a equipe, quando necessária, em até 24 horas. Depois
            de contratar, no <strong>Atendimento Express</strong>, você descreve o caso e envia os documentos pela sua
            área, sem reunião. Um contador habilitado analisa a situação e entrega um relatório do que foi tratado.
          </p>
          <p>
            Quem quiser se aprofundar pode contratar, à parte e quando a agenda estiver aberta, a <strong>Videochamada com o contador</strong>: 30 minutos, com dia e hora marcados.
          </p>
          <p>
            O serviço é <strong>consultivo e contábil</strong>. Não é consultoria jurídica, não substitui advogado e
            não garante resultado específico perante a Receita Federal ou qualquer outro órgão.
          </p>

          <h2>2. Cadastro e conta</h2>
          <ul>
            <li>Você precisa ser maior de 18 anos e fornecer informações verdadeiras e atualizadas.</li>
            <li>O acesso é pessoal. Você é responsável por manter a confidencialidade do seu acesso e por tudo que for feito na sua conta.</li>
            <li>Contas com dados falsos ou usadas para fins ilícitos podem ser suspensas ou encerradas.</li>
          </ul>

          <h2>3. Contratação, preços e pagamento</h2>
          <ul>
            <li>
              Os preços vigentes estão em <Link href="/precos">olacontador.com.br/precos</Link> e são apresentados
              antes da confirmação do pedido.
            </li>
            <li>O pagamento pode ser feito por <strong>Pix</strong>, com desconto, ou por <strong>cartão de crédito</strong>, à vista ou parcelado em até 3 vezes.</li>
            <li>O processamento é feito pelo Asaas. A contratação só é confirmada após a confirmação do pagamento.</li>
            <li>O prazo informado para o serviço começa a contar quando você envia o caso e os documentos pela sua área, e é contado em dias úteis.</li>
            <li>O valor cobre o serviço escolhido para uma situação, como um ano de declaração de imposto de renda. Outras pendências identificadas na análise são informadas antes, cobradas à parte com valor menor que o cheio (nos anos extras de imposto de renda, 20% de desconto) e só são executadas com a sua aprovação.</li>
            <li>O valor combinado é fixo para o escopo contratado. Se o seu caso exigir um trabalho maior, isso será informado e orçado antes de qualquer cobrança adicional.</li>
          </ul>

          <h2>4. Direito de arrependimento</h2>
          <div className={styles.box}>
            <p>
              Por se tratar de contratação fora do estabelecimento comercial, você pode desistir em até{" "}
              <strong>7 dias corridos</strong> contados da contratação, conforme o art. 49 do Código de Defesa do
              Consumidor, com devolução integral do valor pago. Se o atendimento já tiver sido realizado dentro
              desse período, o serviço será considerado prestado. Para exercer o direito, fale com a gente pelo{" "}
              <WhatsAppHexx variante="texto" mensagem="Olá! Quero exercer o direito de arrependimento de um atendimento da Olá, Contador.">WhatsApp {HEXX_WHATSAPP_VISIVEL}</WhatsAppHexx> ou pelo e-mail{" "}
              <a href={`mailto:${OLA_EMAIL}`}>{OLA_EMAIL}</a>.
            </p>
          </div>

          <h2 id="garantia">5. Garantia de reembolso</h2>
          <div className={styles.box}>
            <p>
              Se a nossa equipe concluir que <strong>não consegue resolver o seu caso</strong>, devolvemos o valor
              total que você pagou pelo serviço. A devolução é espontânea: nós procuramos você, explicamos o motivo
              e devolvemos, sem que você precise pedir.
            </p>
          </div>
          <ul>
            <li>
              <strong>Quando vale:</strong> quando, depois da análise do contador, ficar claro que o serviço
              contratado não pode ser concluído por impossibilidade técnica, legal ou por motivo nosso. Por exemplo:
              não conseguimos acessar o sistema do governo necessário, ou o seu caso não tem solução dentro do
              serviço contratado. Se o seu caso exigir um trabalho adicional (como muitos anos de declaração em
              atraso) e, sem ele, o serviço não puder ser concluído, você escolhe: aprova o valor adicional, informado
              antes, ou recebe o valor total de volta.
            </li>
            <li>
              <strong>Como é feita:</strong> avisamos você por e-mail e pela plataforma e devolvemos o valor total
              pago, pelo mesmo meio de pagamento (Pix de volta ou estorno no cartão), com o pedido feito em até 5 dias
              úteis depois do aviso. No cartão, o prazo para o valor aparecer na fatura depende do seu banco.
            </li>
            <li>
              <strong>O que não é &ldquo;não resolver&rdquo;:</strong> o resultado que depende de decisão da Receita
              Federal ou de outro órgão, como restituição, redução de multa ou saída da malha fina. Nossa obrigação é
              conduzir o caso com técnica e cuidado, e não prometer o resultado. Também não se aplica quando o serviço
              foi concluído e entregue (nesse caso vale o retorno grátis em até 7 dias), quando as informações ou os
              documentos pedidos não chegam por mais de 30 dias, ou quando os dados informados não são verdadeiros.
            </li>
            <li>
              Impostos, multas, juros e taxas de órgãos públicos pagos por você diretamente ao governo ou a terceiros
              não fazem parte do valor do serviço e não entram na devolução.
            </li>
            <li>
              Esta garantia soma-se ao direito de arrependimento (seção 4) e aos direitos que o Código de Defesa do
              Consumidor já assegura a você.
            </li>
          </ul>

          <h2>6. Atendimento e andamento do caso</h2>
          <ul>
            <li>No Atendimento Express, o caso entra na fila de análise depois que a triagem mínima é enviada. Documentos faltantes podem suspender o andamento até a complementação.</li>
            <li>O Atendimento Express dispensa reunião e conversa ao vivo. As etapas ficam disponíveis na área do cliente e o aviso do resultado é enviado por e-mail.</li>
            <li>O atendimento inicial, para entender o seu caso, é gratuito e acontece pelo WhatsApp, sem horário marcado. A Clara, assistente virtual, faz a primeira conversa e a equipe assume quando necessário.</li>
            <li>Dúvidas durante o andamento podem ser tiradas pelo WhatsApp ou pelas Mensagens da plataforma.</li>
          </ul>

          <h3 id="conversa">Videochamada com o contador</h3>
          <ul>
            <li>São 30 minutos por vídeo, no dia e na hora escolhidos, para tirar dúvidas e orientar sobre o seu caso. O link de acesso é enviado antes do horário. No fim você recebe os próximos passos por escrito.</li>
            <li>O valor paga só a videochamada. <strong>Nenhum serviço está incluído</strong> e o valor não é abatido de um serviço contratado depois.</li>
            <li>O horário fica reservado quando o pagamento é confirmado. Você pode remarcar uma vez, sem custo, avisando com pelo menos 24 horas de antecedência.</li>
            <li>Se você não comparecer e não avisar antes, a videochamada é considerada realizada. Se nós não pudermos atender, você escolhe outro horário ou recebe o valor de volta.</li>
            <li>O direito de arrependimento (seção 4) vale até a videochamada acontecer.</li>
          </ul>

          <h2>7. Suas responsabilidades</h2>
          <ul>
            <li>Fornecer informações e documentos verdadeiros, completos e legíveis. A qualidade da orientação depende diretamente disso.</li>
            <li>Cumprir prazos e obrigações que forem de sua responsabilidade — pagar guias, entregar declarações, assinar documentos.</li>
            <li>Manter sua conta gov.br ativa, desbloqueada e no nível exigido, quando o serviço contratado depender de acesso a sistemas do governo.</li>
            <li>
              <strong>Acesso gov.br (pessoa física).</strong> Os serviços de pessoa física usam o seu acesso gov.br para
              consultar e entregar. Você o envia depois da contratação, pelo cofre seguro da área do cliente, nunca
              pelo WhatsApp ou por e-mail. Ele é guardado de forma criptografada, tem prazo para expirar e cada uso fica registrado.
              Recomendamos trocar a senha quando o serviço terminar.
            </li>
            <li>
              <strong>Empresas.</strong> Nos serviços de empresa, como a regularização de CNPJ inapto e a baixa, não
              pedimos senha nem certificado digital: usamos só a procuração eletrônica de consulta no e-CAC, que você
              assina pelo gov.br e pode revogar quando quiser.
            </li>
          </ul>

          <h2>8. Radar Fiscal</h2>
          <div className={styles.box}>
            <p>
              <strong>Serviço temporariamente indisponível.</strong> O Radar Fiscal não está sendo comercializado no
              momento. As condições abaixo passam a valer quando ele voltar a ser oferecido.
            </p>
          </div>
          <ul>
            <li>É um serviço de assinatura mensal, cobrado de forma recorrente até que você cancele.</li>
            <li>Verificamos sua Caixa Postal do e-CAC periodicamente e avisamos quando chegar mensagem nova.</li>
            <li>
              O serviço <strong>depende de procuração eletrônica</strong> outorgada por você ao nosso CNPJ no e-CAC.
              Sem ela, ou após a revogação, as consultas não são possíveis.
            </li>
            <li>O cancelamento pode ser pedido a qualquer momento e passa a valer no ciclo seguinte, sem multa.</li>
            <li>O Radar informa o que os sistemas da Receita Federal disponibilizam. Ele não substitui o acompanhamento contábil regular nem garante que nenhuma pendência exista.</li>
          </ul>

          <h2>9. Limites do serviço</h2>
          <p>
            Parte das funções depende de sistemas públicos — Receita Federal, e-CAC, Integra Contador, gov.br.
            Indisponibilidade, lentidão ou mudança de regra nesses sistemas pode impedir ou atrasar uma consulta ou
            emissão, e isso está fora do nosso controle. Quando acontecer, avisaremos e refaremos assim que possível.
          </p>
          <p>Também podemos realizar manutenções programadas na plataforma, com aviso prévio sempre que houver impacto relevante.</p>

          <h2>10. Responsabilidade</h2>
          <ul>
            <li>Respondemos pela adequada prestação do serviço contratado, nos termos do Código de Defesa do Consumidor.</li>
            <li>Não respondemos por prejuízos decorrentes de informações incorretas ou incompletas fornecidas por você, nem por decisões que você tomar contrariando a orientação recebida.</li>
            <li>Não respondemos por multas ou encargos gerados por fatos anteriores à contratação ou por obrigações que sejam da sua responsabilidade e não tenham sido cumpridas.</li>
          </ul>

          <h2>11. Propriedade intelectual</h2>
          <p>
            A plataforma, sua identidade visual e seus conteúdos pertencem à HEXX SERVIÇOS DIGITAIS LTDA. Os
            relatórios emitidos no seu atendimento são seus e você pode usá-los livremente. Seus documentos continuam
            sendo seus — nós apenas os armazenamos para executar o serviço.
          </p>

          <h2>12. Privacidade</h2>
          <p>
            O tratamento dos seus dados pessoais está descrito na nossa{" "}
            <Link href="/privacidade">Política de Privacidade</Link>, que faz parte destes termos.
          </p>

          <h2>13. Alterações</h2>
          <p>
            Podemos alterar estes termos. Mudanças relevantes serão comunicadas pelo e-mail cadastrado ou por aviso
            na plataforma, com antecedência razoável. O uso após a alteração significa concordância com a nova
            versão.
          </p>

          <h2>14. Encerramento</h2>
          <p>
            Você pode encerrar sua conta quando quiser. Podemos encerrar ou suspender contas que descumpram estes
            termos ou a legislação. O encerramento não afeta atendimentos já contratados nem prazos legais de guarda
            de documentos.
          </p>

          <h2>15. Lei aplicável e foro</h2>
          <p>
            Estes termos são regidos pelas leis brasileiras. Fica eleito o foro do domicílio do consumidor para
            dirimir eventuais controvérsias, conforme o Código de Defesa do Consumidor.
          </p>

          <div className={styles.rodape}>
            <p>
              <Link href="/">Início</Link> · <Link href="/precos">Preços</Link> ·{" "}
              <Link href="/privacidade">Política de Privacidade</Link>
              <br />
              © 2026 Olá, Contador · HEXX SERVIÇOS DIGITAIS LTDA · CNPJ 62.414.421/0001-16
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

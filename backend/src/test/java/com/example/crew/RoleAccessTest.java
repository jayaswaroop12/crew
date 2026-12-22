package com.example.crew;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.crew.entity.Community;
import com.example.crew.entity.CommunityMember;
import com.example.crew.entity.CommunityRole;
import com.example.crew.entity.Expense;
import com.example.crew.entity.Notification;
import com.example.crew.entity.NotificationType;
import com.example.crew.entity.Settlement;
import com.example.crew.entity.SplitType;
import com.example.crew.entity.User;
import com.example.crew.repository.ExpenseRepository;
import com.example.crew.repository.NotificationRepository;
import com.example.crew.repository.SettlementRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * The permission table of the whole API. Every endpoint is called as owner, admin, member,
 * outsider and without a login. A new endpoint must be added here, or a test fails.
 */
class RoleAccessTest extends CommunityTestBase {

    private Expense expense; // the owner paid 100 and shares it with target
    private Settlement payment; // target gave the owner 20 back
    private Notification note; // belongs to the member

    @BeforeEach
    @Override
    void createSampleData() {
        super.createSampleData();
        expense = new Expense(community, owner);
        BigDecimal half = new BigDecimal("50");
        expense.update("Dinner", new BigDecimal("100"), owner, LocalDate.of(2026, 12, 20));
        expense.share(SplitType.EQUAL, Map.of(owner.getId(), half, target.getId(), half), Map.of(),
                Map.of(owner.getId(), owner, target.getId(), target));
        expenses.save(expense);
        payment = settlements.save(new Settlement(community, target, owner, new BigDecimal("20")));
        note = notifications.save(new Notification(member, community, NotificationType.EVENT, event.getId(), "Hi"));
    }

    @Override
    protected String fill(String text) {
        return text == null ? null : super.fill(text).replace("{expense}", expense.getId().toString())
                .replace("{payment}", payment.getId().toString()).replace("{note}", note.getId().toString());
    }

    /** Method | address | JSON body | status for owner | admin | member | outsider | no login. */
    private static final String TABLE = """
            GET    | /api/health                                |          | 200 | 200 | 200 | 200 | 200
            POST   | /api/auth/register                         | REGISTER | 201 | 201 | 201 | 201 | 201
            POST   | /api/auth/login                            | LOGIN    | 200 | 200 | 200 | 200 | 200
            POST   | /api/auth/refresh                          |          | 401 | 401 | 401 | 401 | 401
            POST   | /api/auth/logout                           |          | 204 | 204 | 204 | 204 | 204
            POST   | /api/auth/verify-email                     | CODE     | 400 | 400 | 400 | 400 | 400
            POST   | /api/auth/resend-code                      | EMAIL    | 204 | 204 | 204 | 204 | 204
            POST   | /api/auth/forgot-password                  | EMAIL    | 204 | 204 | 204 | 204 | 204
            POST   | /api/auth/reset-password                   | RESET    | 400 | 400 | 400 | 400 | 400
            GET    | /api/me                                    |          | 200 | 200 | 200 | 200 | 401
            GET    | /api/me/events                             |          | 200 | 200 | 200 | 200 | 401
            GET    | /api/me/polls                              |          | 200 | 200 | 200 | 200 | 401
            GET    | /api/me/balances                           |          | 200 | 200 | 200 | 200 | 401
            GET    | /api/me/notifications                      |          | 200 | 200 | 200 | 200 | 401
            GET    | /api/me/notifications/unread-count         |          | 200 | 200 | 200 | 200 | 401
            PUT    | /api/me/notifications/{note}/read          |          | 404 | 404 | 204 | 404 | 401
            PUT    | /api/me/notifications/read-all             |          | 204 | 204 | 204 | 204 | 401
            POST   | /api/communities                           | NAME     | 201 | 201 | 201 | 201 | 401
            GET    | /api/communities                           |          | 200 | 200 | 200 | 200 | 401
            GET    | /api/communities/{id}                      |          | 200 | 200 | 200 | 403 | 401
            DELETE | /api/communities/{id}                      |          | 204 | 403 | 403 | 403 | 401
            GET    | /api/communities/{id}/members              |          | 200 | 200 | 200 | 403 | 401
            PATCH  | /api/communities/{id}/members/{target}     | ROLE     | 200 | 403 | 403 | 403 | 401
            DELETE | /api/communities/{id}/members/{target}     |          | 204 | 204 | 403 | 403 | 401
            DELETE | /api/communities/{id}/members/{admin}      |          | 204 | 403 | 403 | 403 | 401
            DELETE | /api/communities/{id}/members/{owner}      |          | 403 | 403 | 403 | 403 | 401
            DELETE | /api/communities/{id}/members/me           |          | 403 | 204 | 204 | 403 | 401
            POST   | /api/communities/{id}/invite-code          |          | 200 | 200 | 403 | 403 | 401
            GET    | /api/invites/invite-1                      |          | 200 | 200 | 200 | 200 | 401
            POST   | /api/invites/invite-1/join                 |          | 409 | 409 | 409 | 201 | 401
            GET    | /api/communities/{id}/events               |          | 200 | 200 | 200 | 403 | 401
            POST   | /api/communities/{id}/events               | EVENT    | 201 | 201 | 403 | 403 | 401
            GET    | /api/communities/{id}/events/{event}       |          | 200 | 200 | 200 | 403 | 401
            PUT    | /api/communities/{id}/events/{event}       | EVENT    | 200 | 200 | 403 | 403 | 401
            DELETE | /api/communities/{id}/events/{event}       |          | 204 | 204 | 403 | 403 | 401
            PUT    | /api/communities/{id}/events/{event}/rsvp  | RSVP     | 200 | 200 | 200 | 403 | 401
            GET    | /api/communities/{id}/events/{event}/rsvps |          | 200 | 200 | 200 | 403 | 401
            GET    | /api/communities/{id}/polls                |          | 200 | 200 | 200 | 403 | 401
            POST   | /api/communities/{id}/polls                | POLL     | 201 | 201 | 403 | 403 | 401
            GET    | /api/communities/{id}/polls/{poll}         |          | 200 | 200 | 200 | 403 | 401
            PUT    | /api/communities/{id}/polls/{poll}         | POLL     | 200 | 200 | 403 | 403 | 401
            DELETE | /api/communities/{id}/polls/{poll}         |          | 204 | 204 | 403 | 403 | 401
            PUT    | /api/communities/{id}/polls/{poll}/vote    | VOTE     | 200 | 200 | 200 | 403 | 401
            GET    | /api/communities/{id}/expenses             |          | 200 | 200 | 200 | 403 | 401
            POST   | /api/communities/{id}/expenses             | EXPENSE  | 201 | 201 | 201 | 403 | 401
            GET    | /api/communities/{id}/expenses/{expense}   |          | 200 | 200 | 200 | 403 | 401
            PUT    | /api/communities/{id}/expenses/{expense}   | EXPENSE  | 200 | 200 | 403 | 403 | 401
            DELETE | /api/communities/{id}/expenses/{expense}   |          | 204 | 204 | 403 | 403 | 401
            GET    | /api/communities/{id}/balances             |          | 200 | 200 | 200 | 403 | 401
            GET    | /api/communities/{id}/settlements          |          | 200 | 200 | 200 | 403 | 401
            POST   | /api/communities/{id}/settlements          | PAYMENT  | 201 | 403 | 403 | 403 | 401
            DELETE | /api/communities/{id}/settlements/{payment} |         | 204 | 403 | 403 | 403 | 401
            GET    | /api/communities/{id}/activity             |          | 200 | 200 | 200 | 403 | 401
            """;

    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private ExpenseRepository expenses;
    @Autowired private SettlementRepository settlements;
    @Autowired private NotificationRepository notifications;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping springEndpoints;

    @ParameterizedTest(name = "{0} {1}")
    @CsvSource(delimiter = '|', textBlock = TABLE)
    void everyRoleGetsTheRightAnswer(String method, String path, String body, int asOwner, int asAdmin, int asMember,
            int asOutsider, int asNobody) throws Exception {
        String[] names = {"owner", "admin", "member", "outsider", "nobody"};
        int[] expected = {asOwner, asAdmin, asMember, asOutsider, asNobody};
        for (int i = 0; i < names.length; i++) {
            createSampleData(); // fresh data, because the last request may have deleted something
            if ("LOGIN".equals(body)) {
                User login = new User("Login", "login@example.com", passwordEncoder.encode("password1"));
                login.verifyEmail();
                users.save(login);
            }
            User caller = new User[] {owner, admin, member, outsider, null}[i];
            int status = send(method, fill(path), fill(json(body)), caller).andReturn().getResponse().getStatus();
            assertThat(status).as("%s %s as %s", method, path, names[i]).isEqualTo(expected[i]);
        }
    }

    /** Asks Spring for all endpoints of our app and compares them with the table. */
    @Test
    void noEndpointIsMissingFromTheTable() {
        Set<String> inTable = TABLE.lines().map(line -> line.split("\\|"))
                .map(cells -> cells[0].strip() + " " + cells[1].strip()
                        .replaceAll("\\{(target|admin|owner)}", "{memberId}")
                        .replace("{event}", "{eventId}").replace("{poll}", "{pollId}")
                        .replace("{expense}", "{expenseId}").replace("{payment}", "{settlementId}")
                        .replace("{note}", "{notificationId}")
                        .replace("invite-1", "{code}"))
                .collect(Collectors.toCollection(TreeSet::new));

        Set<String> inApp = new TreeSet<>();
        springEndpoints.getHandlerMethods().forEach((info, handler) -> {
            if (handler.getBeanType().getName().startsWith("com.example.crew.")) {
                info.getMethodsCondition().getMethods().forEach(method ->
                        info.getPatternValues().forEach(path -> inApp.add(method + " " + path)));
            }
        });

        assertThat(inApp).hasSizeGreaterThanOrEqualTo(51);
        assertThat(inTable).as("Add every new endpoint to TABLE").isEqualTo(inApp);
    }

    @Test
    void ownerOfAnotherCommunityIsStillAnOutsiderHere() throws Exception {
        for (String[] cells : Arrays.stream(TABLE.split("\n")).map(line -> line.split("\\|")).toList()) {
            if (cells[1].contains("{id}")) {
                createSampleData();
                Community other = communities.save(new Community("Other", null, "invite-2", outsider));
                members.save(new CommunityMember(other, outsider, CommunityRole.OWNER));

                String body = cells[2].isBlank() ? null : fill(json(cells[2].strip()));
                int status = send(cells[0].strip(), fill(cells[1].strip()), body, outsider)
                        .andReturn().getResponse().getStatus();
                assertThat(status).as(cells[0] + cells[1]).isEqualTo(403);
            }
        }
    }

    @Test
    void demotedAdminLosesRightsEvenWithAnOldToken() throws Exception {
        String oldToken = tokenFor(admin);
        send("PATCH", fill("/api/communities/{id}/members/{admin}"), "{\"role\":\"MEMBER\"}", owner)
                .andExpect(status().isOk());

        mockMvc.perform(delete(fill("/api/communities/{id}/events/{event}"))
                .header("Authorization", "Bearer " + oldToken)).andExpect(status().isForbidden());
        assertThat(events.existsById(event.getId())).isTrue();
    }

    @Test
    void extraFieldsInTheJsonGiveNoExtraRights() throws Exception {
        send("POST", "/api/invites/invite-1/join", "{\"role\":\"OWNER\",\"userId\":" + owner.getId() + "}", outsider)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.myRole").value("MEMBER"));

        String created = "{\"name\":\"Mine\",\"id\":1,\"createdBy\":%1$d,\"userId\":%1$d}".formatted(owner.getId());
        send("POST", "/api/communities", created, member).andExpect(status().isCreated());
        assertThat(members.findByUserId(owner.getId())).hasSize(1); // the real owner got nothing new

        send("POST", "/api/auth/register", """
                {"name":"Eve","email":"eve@example.com","password":"password1","confirmPassword":"password1",
                 "emailVerified":true,"passwordHash":"x","role":"OWNER"}""", null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.emailVerified").value(false));
    }

    /** Turns the short names in the table into real JSON. */
    private static String json(String name) {
        return switch (name) {
            case null -> null;
            case "REGISTER" -> "{\"name\":\"New\",\"email\":\"new@example.com\",\"password\":\"password1\","
                    + "\"confirmPassword\":\"password1\"}";
            case "LOGIN" -> "{\"email\":\"login@example.com\",\"password\":\"password1\"}";
            case "EMAIL" -> "{\"email\":\"nobody@example.com\"}";
            case "CODE" -> "{\"email\":\"nobody@example.com\",\"code\":\"123456\"}";
            case "RESET" -> "{\"email\":\"nobody@example.com\",\"code\":\"123456\",\"password\":\"password1\","
                    + "\"confirmPassword\":\"password1\"}";
            case "NAME" -> "{\"name\":\"Book club\"}";
            case "ROLE" -> "{\"role\":\"ADMIN\"}";
            case "RSVP" -> "{\"status\":\"GOING\"}";
            case "EVENT" -> "{\"title\":\"Beach\",\"venue\":\"Marina\",\"eventDate\":\"2099-01-10T09:00:00Z\"}";
            case "POLL" -> "{\"question\":\"When?\",\"options\":[\"Sat\",\"Sun\"],\"multipleChoice\":false,"
                    + "\"anonymous\":true,\"deadline\":\"2099-01-10T09:00:00Z\"}";
            case "EXPENSE" -> "{\"title\":\"Tea\",\"amount\":60,\"paidById\":{owner},\"expenseDate\":\"2026-12-20\","
                    + "\"splitType\":\"EQUAL\",\"shares\":[{\"userId\":{owner}},{\"userId\":{target}}]}";
            case "PAYMENT" -> "{\"fromUserId\":{target},\"toUserId\":{owner},\"amount\":10}";
            case "VOTE" -> "{\"optionIds\":[{option}]}";
            default -> throw new IllegalArgumentException("Unknown body: " + name);
        };
    }
}

/* ===================== 방학관리 체크리스트 (사용자 정의 폴더 양식: vacationChecklist) =====================
   원본: 교실장_방학관리 체크리스트 · 코칭매니저_방학관리 체크리스트 (워드 문서)
   저장: folderEntries 문서 1개 = 시즌 × 지점 × 역할 (kind:"vacation", 문서 id 고정)
         { season, branchId, branchName, role:"room"|"coach", checks:{항목id:{by,t}|null}, notes:{주제번호:메모} }
         시즌 목록은 kind:"vacationSeasons" 문서 1개 (팀장만 추가)
   권한: 팀장은 전 지점 체크, 원장님은 폴더 작성 권한이 "전원 작성 가능"일 때 자기 지점만 체크(화면에서 제한).
   지점: 업무 트레킹과 같은 목록(본사·진학중계 제외). 항목 문구는 아래 VAC_DATA에서 고칠 수 있습니다.
         단, 항목 순서를 바꾸면 기존 체크 위치가 어긋나니 문구 수정만 권장합니다.
=========================================================================================== */

export const VAC_DATA = {
"room": [
{
"when": "방학 전",
"topic": "프로그램 기획",
"sections": [
{
"title": "준비하기",
"items": [
"개별지도 프로그램 기획 회의 일정을 설정한다.",
"회의는 원장, 교실장, 코칭매니저가 모두 함께한다.",
"프로그램 기획 회의 양식에 따라 미리 작성하여 회의에 참여한다.",
"학생, 학부모가 니즈를 가질 만한 과목별, 학년별 프로그램을 대상 학년, 성적대 별로 고민해서 작성한다.",
"예상 콤마 수를 미리 작성해오면 회의 진행이 수월하다. (ex 주 5콤마 X 8주 완성 등)"
]
},
{
"title": "회의 후",
"items": [
"진행하기로 한 좋은 프로그램은 회의 후 교실장이 따로 정리하고 내부용으로 원장, 코칭매니저에게 배부한다."
]
}
]
},
{
"when": "방학 전",
"topic": "콤마 증강",
"sections": [
{
"title": "준비하기",
"items": [
"방학 프로그램이 정리되면 방학을 대비하여 학생들의 콤마 수를 결정할 회의를 진행한다.",
"회의 양식을 공유하고 그에 따라 매니저들이 관리 학생 전체에 대해 개별지도 전략을 세울 수 있도록 안내한다.",
"코칭매니저는 프리미엄 학생과 Only 상담관리 학생들을 구분 없이 전부 작성하고, 방학 동안 개별지도를 어떻게 시킬지 전략을 설정한다.",
"프리미엄 학생의 경우 방학 동안의 학습 목표를 떠올리고 그에 맞게 콤마 수를 늘려 목표를 달성하기 위해 충분한 학습이 가능하도록 한다.",
"추가로 진행해야 할 과목이 있다면 어떤 과목이고 콤마 수는 얼마나 필요한지 등 추천 전략을 세워온다.",
"교실장은 프리미엄 학생과 Only T 학생에 대한 전략을 설정하여 작성한다.",
"프리미엄 학생의 개별지도 과목 콤마 증강 내용을 작성하되 그 외 과목에 대한 니즈도 파악하고 추천 전략을 세운다.",
"이를 위해 평상시 학생의 개별지도 외 과목 학습에 대해서도 관심을 가지고 소통하는 편이 좋다.",
"코칭매니저와 교실장의 의견을 서로 공유하며 추가로 추천하거나 조정할 학생에 대해 논의한다.",
"기획했던 방학 프로그램을 추천할 학생들도 리스트업하고 대상 학년이나 성적대와 맞는지 확인한다.",
"최종적으로 학생들의 방학 개별지도 콤마를 확정한다.",
"지점의 개별지도 주당 콤마 수가 얼마나 증가하는지 확인하고, 개별지도의 콤마 목표와 유사한 지 비교한다.",
"방학은 학생들이 다음 학기/학년을 준비할 기회이다. 또, 긴 시간을 학습하는 만큼 자기주도학습만 했을 때 더 늘어지거나 체력적으로 부담을 느끼는 경우가 많다. 개별지도를 활용해서 학습을 당겨줄 뿐 아니라 환기 차원에서도 도움이 될 수 있도록 적극적으로 콤마를 추천한다.",
"학생, 학부모에 추천할 때 쓸 수 있도록 한 눈에 들어오는 프로그램 추천지 형태로 제작하고, 추천지 활용한다."
]
}
]
},
{
"when": "방학 2-4주 전",
"topic": "추천 기간",
"sections": [
{
"title": "추천 전",
"items": [
"보통 이 기간은 기말고사 기간과 겹친다. 학생의 시험기간 과정에서 드러나는 학습적 이슈를 방학 전략으로 연결하고 전략을 설정하여 어필할 수 있도록 준비한다.",
"미리 방학 개별지도 프로그램에 대한 기대감을 가질 수 있도록 자주 학생들에게 언급해주면 좋다."
]
},
{
"title": "추천",
"items": [
"프리미엄 학생의 경우 개별지도 추천은 교실장과 코칭매니저가 함께 협업해서 진행한다.",
"시험이 없는 학년의 학생이나 시험 기간 도중 학습 또는 행동 등 이슈가 있다고 판단되는 학생의 학부모님은 미리 내방 상담으로 모신다.",
"이 때 프리미엄 학생의 경우 코칭매니저의 상담이 끝난 후 교실장이 들어가 개별지도와 관련해서 상담을 진행한다.",
"코칭매니저와 사전 논의한 바에 맞게, 학생에 대한 학습적 진단과 앞으로의 관리 방향을 설명한다.",
"두 명의 매니저가 같은 목소리를 냄으로써 신뢰도를 쌓을 수 있다.",
"콤마 증강 회의를 통해 확정한 학생의 방학 개별지도 콤마 수와 전략을 안내드리고 적극적으로 추천한다.",
"Only 상담관리 학생 중 개별지도가 필요하다고 판단하고 콤마 추천을 예정한 학생의 경우, 인사 겸 개별지도 설명/추천을 위해 코칭매니저의 상담 이후 교실장이 들어가 상담을 진행한다.",
"Only T 학생의 경우 학부모님을 따로 모시고 내방 상담을 진행한다.",
"교실장은 개인 룸이 없기 때문에 미리 공간을 확보해두고 어머님을 모신다."
]
},
{
"title": "전략 구체화",
"items": [
"개별지도 방학 운영을 위해 코칭매니저와 각각 일대일 면담을 진행한다.",
"작성한 콤마 증강&면담 양식을 가지고 학생 별 방학 전략에 대해 구체적으로 나눈다.",
"이 때, 개별지도 백업을 위해 코칭매니저는 어떠한 역할을 할 것인지를 구체적으로 정해야 방학 동안 개별지도가 잘 관리될 수 있다.",
"방학 기간 동안 코칭매니저가 숙제 관리만 하지 않도록 주의해야 한다. 과목을 충분하게 학습할 수 있는 기회이기 때문에, 학생이 성장할 수 있도록 추가 교재 진행 여부, 선행/후행 구분 관리 등 꼼꼼하게 협업 내용을 논의한다.",
"평상시 해당 코칭매니저의 학생들이 숙제를 잘 해오지 않거나 복습이 잘 되어있지 않은 등 백업 과정에서 이슈가 있다면 그 이슈에 대해서도 꼭 다루고 개선될 수 있도록 이야기한다."
]
},
{
"title": "기타",
"items": [
"구성원들과 의견을 나누어 개별지도실 규칙을 다시 셋팅한다.",
"쉬는 시간이나 CT 시간, 화장실/물 마시러 이동하는 부분 등에 대해 구체적으로 정한다.",
"새로운 규칙은 모든 파티션이나 책상에 코팅지로 잘 부착하고 학생들에게 자주 안내하여 정돈된 개별지도실이 될 수 있도록 한다."
]
}
]
},
{
"when": "시험 마무리 또는 방학 1주 전",
"topic": "최종단계",
"sections": [
{
"title": "추천 마무리",
"items": [
"코칭매니저가 학생과의 시험 분석 상담을 마치고 방학 개별지도 전략에 대해 이야기 나눌 수 있도록 한다.",
"코칭매니저와의 상담 후 필요시 (추천이 잘 되지 않았다고 생각이 들거나 학생이 고민하는 경우) 교실장도 학생과 상담을 진행한다.",
"시험 후/방학 전 시기로 학부모 내방 상담을 할 때에는 교실장이 100% 상담에 참여하고, 코칭매니저와 같은 목소리를 내어 개별지도를 추천할 수 있도록 한다.",
"마찬가지로 Only 상담관리 학생의 경우에도 개별지도 추천을 위해서 교실장이 학부모님과 상담을 진행한다.",
"원장에게 설명을 들었더라도 개별지도를 기억 못하실 가능성이 크기 때문에, 개별지도가 어떤 프로그램이고 학생에 대한 개별지도 전략이 방학 기간 동안 학생을 얼마만큼 성장시킬 수 있는지에 대한 내용 등을 꼼꼼하게 설명 드리고 개별지도를 추천한다.",
"Only 개별지도 학생 역시 해당 과목에 대한 시험 분석을 토대로 학부모님을 모셔 상담을 진행한다.",
"시험 대비 과정에서 아쉬웠거나 결과에서 아쉬웠던 부분 역시 방학 전략에 담아 개별지도를 추천한다.",
"이 때, 학생의 전략을 담은 단원관리표를 임시로 제작하여 보여드리면 효과적으로 전략을 전달할 수 있다.",
"추천이 모두 완료되고 학생의 개별지도 과목, 콤마 수 등까지 결정한 뒤, 최종 단원관리표를 제작한다"
]
}
]
},
{
"when": "방학 1주-중간 점검",
"topic": "초기/중간 점검",
"sections": [
{
"title": "초기장악/확인",
"items": [
"단원관리표 제작이 모두 완료되었는지 확인한다.",
"방학 기간 동안 코칭매니저와의 면담 시간을 미리 설정해두어 학습기록표를 꾸준하게 확인할 수 있도록 한다.",
"방학은 특히 학생들과 오전부터 내내 함께 있기 때문에 코칭매니저의 경우 학습기록표를 읽을 시간이 잘 나지 않는다.",
"개별지도를 적극적으로 추천 해놓고 진행되는 상황을 모르면 안되기 때문에 시간을 분명하게 정해두고 코칭매니저가 와서 학습기록표를 꼭 읽을 수 있도록 한다.",
"사전에 의논했던 방식과 수업 방향에 맞게끔 수업이 진행될 수 있도록 수업 전 튜터들에게 상세히 안내하고 강조한다.",
"단원관리표에 작성해도 튜터들이 늘 읽지 않을 수 있기 때문에 단원관리표를 꼭 확인해달라고도 공지한다.",
"학기 중과는 다르게 기반 학습이나 선행/후행이 진행되기 때문에 수업 방식에 낯설어하는 학생도 있을 수 있다.",
"학생이 혼란스럽지 않도록 교실장이 학생, 코칭매니저와 각각 수시로 소통해야 한다.",
"튜터가 학생에게 “이거 어떻게 하면 돼?”, “그냥 나가면 돼?”, “어디까지 나갈까?” 등 질문하는 경우에 특히 큰 혼란이 생길 수 있다.",
"튜터 역시 방학이 낯설거나 처음일 수 있으니 미리 충분히 설명하여 학생이 난감한 상황에 처하지 않도록 한다.",
"수업을 진행해보니 예상과 다르게 흘러갈 수도 있다. 변화가 필요하다면 빠르게 방식을 변경하도록 한다.",
"당연히 코칭매니저, 학생과 충분히 이야기가 되어야 한다."
]
},
{
"title": "중간점검",
"items": [
"교실장과 코칭매니저가 계획한 전략에 맞게 잘 진행되고 있는지 중간 점검하는 시간을 가진다.",
"미리 각 코칭매니저와 일대일로 면담하는 시간을 설정하여 충분한 시간을 가지고 면담할 수 있도록 한다.",
"단원관리표와 학습기록표, 방학 콤마 증강 양식을 활용하여 진행한다.",
"진도가 빠르거나 느리거나, 학생의 이해도가 낮은 등 이슈가 있을 시, 필요하다면 빠르게 전략을 수정한다.",
"이와 관련해서는 당연히 학생, 학부모와 소통하도록 한다."
]
}
]
},
{
"when": "개학 1-2주 전",
"topic": "마무리",
"sections": [
{
"title": "마무리",
"items": [
"방학을 앞두고 정했던 목표와 실제 학생의 현황을 비교한다.",
"계획 또는 전략에 따라 잘 이행된 학생과 그렇지 않은 학생을 정리해본다.",
"계획에 맞게 잘 진행된 학생의 경우 어떤 특징이 있는지 정리해보고, 방학 성공 사례로 남겨둔다.",
"계획과 다르게 잘 진행되지 않은 학생의 경우 왜 그런지에 대해 원인을 분석하고, 앞으로의 전략 설정 시 반영한다.",
"전략과 달리 진행된 학생의 경우 상시로 학부모, 학생과 이에 관련한 내용이 소통 되어야 한다.",
"학생과 함께 방학을 돌아보는 시간을 갖는다.",
"긍정적이었던 부분과 아쉬웠던 부분을 나누어 생각해볼 수 있도록 하고, 방학 기간 동안 학생이 수고했음을 충분히 전달한다."
]
},
{
"title": "개학 준비",
"items": [
"남은 기간 동안 방학에 진행하던 선행/후행 학습을 진행할지, 학기에 맞추어 현행 학습을 전환할지 결정한다.",
"변경할 시기를 정확하게 정하고 학부모, 학생과 공유한다.",
"프리미엄의 경우 코칭매니저와 이에 대해 논의하는 시간을 가져 결정하도록 한다.",
"학부모와의 내방 상담을 통해 방학을 마무리 하고 새학기 대비 전략에 대해 전달하여 새로운 기대감을 심어드린다.",
"방학 기간 동안 학생이 잘 했던 점과 성장한 점을 찾아 충분히 칭찬하고, 학부모님께서도 댁에서 학생을 충분히 칭찬해 달라고 전달한다."
]
}
]
},
{
"when": "상시",
"topic": "운영",
"sections": [
{
"title": "방학 상시",
"items": [
"방학 기간 동안 개별지도 콤마 수를 더 늘려서 믿고 맡겨 주시는 만큼 학부모님도 굉장히 궁금해하고 계실 것이다.",
"학생이 잘 하고 있는 점, 성장하고 있는 부분, 개별지도가 잘 진행되고 있는 점 등에 대해 학부모님께 전달하고 충분히 칭찬해달라고 말씀드린다.",
"학생과의 간단한 상담 시간을 통해서 학생이 긍정적으로 변화하고 있는 부분에 대해 꼭 짚어주고 칭찬, 격려한다.",
"아쉬운 점이나 이슈와 관련해서도 주저없이 학부모와 소통한다.",
"단, 잘 진행되지 않는 점들은 꼭 개선 방향도 함께 전달 드려서 학부모님이 불안하지 않도록 한다.",
"학생 역시 동일하게 소통한다.",
"Only T 학생의 경우 프리미엄 학생과는 달리 남아서 학습을 추가로 하지도, 숙제를 하는 시간을 계획표에 넣고 챙기지도 않기 때문에 학기 중과 동일한 이슈가 발생할 수도 있다.",
"방학 중도에도 숙제 이행도나 진도 속도 차이 등 이슈라고 판단된다면 프리미엄으로 전환할 지에 대해 고민하고 추천하여 남은 방학을 알차게 채울 수 있도록 한다.",
"타 학원 일정 때문에 Only 개별지도를 선택한 경우라면 긴 시간 이용 가능한 방학이 상담관리를 체험하기 위한 좋은 기회이니 적극적으로 추천한다."
]
},
{
"title": "운영 TIP",
"items": [
"방학 시간표를 새로 제작해야 하기 때문에 운영할 시간대를 재설정한다.",
"방학 동안 충분한 콤마가 운영될 수 있도록 하루 네 콤마에서 다섯 콤마까지 운영한다.",
"튜터를 미리 충분히 수급해 두도록 하며, 근무 가능한 시간대도 확인해 둔다.",
"방학을 앞두고 방학 운영에 대한 튜터 교육을 실시한다.",
"방학 개별지도 목표 콤마 수를 미리 원장과 상의 하에 설정해두고, 모든 구성원과 공유하여 적극적은 콤마 추천을 독려한다."
]
}
]
}
],
"coach": [
{
"when": "방학 전",
"topic": "방학관리 준비",
"sections": [
{
"title": "방학 프로그램 안내 및 추천",
"items": [
"지점 내에서 기획한 방학 프로그램을 학생에게 어떻게 전달하는가에 따라 참여율이 달라진다. 그러므로 매니저는 프로그램 안내문을 꼭 출력한 뒤, 학생에게 설명해준다.",
"특히 학생이 꼭 했으면 하는 것이 있다면, 필요한 이유에 대해 자세한 설명과 그 효과에 대해서도 잘 전달하여 기대감을 조성해준다.",
"학습뿐만 아니라 행동변화와 개선을 위한 지점 내 이벤트도 적극 동참하여 동기부여 받을 수 있도록 한다."
]
}
]
},
{
"when": "방학 전",
"topic": "정신관리",
"sections": [
{
"title": "방학 목표 상담",
"items": [
"기말고사 이후부터 방학 전까지 1-2주 정도의 시간여유가 있다. 이 때 바로 학습 상담으로 들어가면 학생이 너무 지칠 수 있으므로, 정신과 마음을 가다듬을 수 있는 정신 상담에 초점을 맞춘다.",
"자연스럽게 방학 동안 하고 싶은 일들에 대해 이야기를 하면서 어느 정도 학생의 방학 계획 및 니즈를 파악한 후 본격적인 방학 목표 상담을 진행한다.",
"방학을 맞이하기 전에 정신 상담에서 가장 중요한 것은 학생의 마인드 세팅과 방학을 어떻게 보낼 것인지 각오를 잘 다질 수 있도록 도와준다.",
"그런 각오로 이번 방학을 잘 보내면 정신/학습/행동적인 부분에서 분명히 한 단계 성장할 것임을 전달하고, 예전 방학보다 알찬 방학이 될 것이라는 인식을 심어준다.",
"방학은 평소보다 학습 시간이 늘어나서 학기 중보다 오히려 힘들 수 있음을 충분히 공감해주고 매니저가 많이 도와줄 것이니 걱정 말라고 안심시켜준다.",
"상담을 통해 워크시트에 작성한 각오와 다짐은 프린트하여 셀프리더/학습실 책상/ 지점 내 목표 게시판에 꼭 붙여둔다."
]
},
{
"title": "정신 상담 주제 설정",
"items": [
"다른 시기보다 방학은 정신 상담에 좀더 집중할 수 있는 시기이다. 중학생의 경우 진로 찾기 및 동기 부여 상담을 진행하고, 고등학생의 경우 입시 및 학생부 관련 상담으로 방향을 잡는다.",
"매니저와 학기 중에는 시간 상 못했던 즐겁고 재미있는 상담을 2-3 회차로 구성한다.",
"이는 다음 회차 상담의 호기심과 기대감을 줘서 매니저가 전달하고자 하는 메시지를 강조하는 효과가 있다.",
"상담 시에는 매니저의 말만 일방적으로 전달하고 끝나는 것이 아니라, 학생의 이야기를 경청하고 공감하는 상담이 될 수 있도록 학생의 표정과 반응을 계속 관찰한다."
]
}
]
},
{
"when": "방학 전",
"topic": "학습관리",
"sections": [
{
"title": "학습 전략 세우기",
"items": [
"기말고사 분석 시트를 꺼내어 부족한 과목 및 파트를 다시 확인하고 방학 동안 주력할 과목을 선정한다.",
"일반적으로 방학 기간에는 수학 선행과 영어 파트별 학습을 우선 순위로 잡되, 국어 기반 학습이 필요한 학생은 꼭 반영하도록 한다.",
"수학 과목은 후행/선행을 모두 짚어야 하는데 후행 학습 교재는 유형문제집이 아닌 기본서로 한다.",
"특히 취약 파트만 뽑아서 2-3주 안에 개념을 정리하는 방식으로 후행에 너무 긴 시간을 쓰지 않도록 하고, 개별지도 병행 여부도 잘 판단한다.",
"수학 선행 학습은 반드시 개별지도를 추천하여 진행하고, 진행할 교재 추천과 진도 및 1회독이 완성되는 시점 등도 구체적으로 잘 생각해서 전달한다."
]
},
{
"title": "교재 추천법",
"items": [
"학생에게 맞는 교재를 추천 하려면 학생에 대한 정확한 진단이 우선시 되어야 한다.",
"진단을 위한 도구는 지난 학기 성적표(최소 2번 이상), 지난 시험 분석시트, 지난 시험지, VLT 보고서, 과목별 진단평가 등을 종합적으로 분석하고 학생별로 어떤 과목, 어떤 파트가 취약한지를 파악해야 한다.",
"각 과목별, 취약파트를 위한 교재를 선정하였다면 그 교재의 선정 이유와 필요성을 학생에게 전달한다.",
"특히 교재가 마무리 되었을 때 학습적으로 나아질 자신의 모습에 기대감을 갖게 하는 것도 중요하다."
]
},
{
"title": "교재 활용법",
"items": [
"학생에게 맞는 교재 선정만큼 그 교재를 제대로 활용하는 것도 매우 중요하므로 잘 전달해야 한다.",
"교재가 준비되면 첫 날에는 매니저와 함께 그 교재의 목차부터 답지까지 함께 훑어보는 시간을 갖는다.",
"목차에서는 교재의 구성 및 단원별 제목을 보면서 교재의 시작과 마무리 되는 시기를 예상해본다.",
"교재의 본론으로 들어가 개념 및 문제풀이가 단계별로 어떻게 나눠져 있는지 확인하면서, 학습하는 방법 및 순서를 전달한다.",
"마지막으로 답지는 채점 용으로 있는 것이 아님을 강조하고 문제풀이 후 채점과 답지(해설지)를 활용하여 오답하는 방법까지 자세하게 설명해준다.",
"교재를 시작할 때, 첫 페이지에 시작 날짜( ex. 2016. 11. 01~ )와 목표(ex. 국어 어법 마스터하기)를 적고 즐거운 마음으로 시작하도록 한다."
]
},
{
"title": "방학 주간시간표/텀스케줄러 작성",
"items": [
"학생이 방학 동안 에듀플렉스에 최대 머무르는 시간을 확보한다. 단, 저학년일 경우에는 너무 길게 붙잡아 두면 오히려 역효과가 나기 때문에 주의한다.",
"이때 매니저가 일방적으로 시간을 정하면 학생의 반발심이 생길 수 있으므로, 학생과 학습 시간을 조율한다.",
"등/하원 시간을 정하고 머무는 시간을 활용하여 주간 시간표를 잘 때는, 방학 프로그램→개별지도→세미나→상담→숙제시간을 우선적으로 넣고 남는 시간에 다른 학습을 넣어 주간 시간표를 작성한다.",
"주간시간표를 바탕으로 과목별 교재, 1회 학습 분량, 주 학습 횟수 등을 정하여 구체적인 텀스케줄러를 작성한다."
]
},
{
"title": "개별지도 추천 및 진도 계획",
"items": [
"평소 학습 점검을 통해 개별지도가 필요한 과목을 미리 생각한다.",
"과목별로 필요한 영역 또는 선행 그리고 후행을 할 것인지 정하고, 교실장과 먼저 상의하여 가이드를 잡은 후에 학생 상담을 진행한다.",
"학생에게 전달할 때는 무턱대고 개별지도를 추천하면 안되고, 현재 학습 상태에 대한 객관적 분석과 함께 개별지도가 왜 필요한지에 대해서 충분히 설명한 후에 추천한다.",
"기존에 개별지도를 하던 학생들은 방학 진도 목표에 따라서 자연스럽게 콤마수를 늘리도록 한다.",
"방학이 되면서 새롭게 시작하는 학생은 목표 진도의 니즈를 파악하고 교재가 끝나는 시기를 고려한 콤마수를 제시한다.",
"개별지도 시작 전에는 교실장이 개별지도 오리엔테이션을 반드시 진행해야 하며, 담당 매니저는 한번 더 개별지도의 특징 그리고 효과 수업 진행 방법 등을 전달해준다.",
"학생의 수준에 따라 진도교재/숙제교재/복습교재 등으로 나누고 텀스케줄러에 넣어 꼼꼼하게 관리한다."
]
}
]
},
{
"when": "방학 전",
"topic": "행동관리",
"sections": [
{
"title": "시간 관리",
"items": [
"방학에는 아침 등원 시간 관리가 매우 중요하므로 등원 시간의 중요성과 함께 시간 관리의 중요성에 대해서 다시 한번 강조한다.",
"방학 시작부터 등원 시간을 잘 지킬 수 있도록 EARLY BIRD 와 같은 지점 내 이벤트를 적극 활용하여 동기부여를 시킨다.",
"학기 중에는 머무는 시간에 제한이 있어 아쉬웠던 부분을 언급하고, 이번 방학은 최대로 공부시간을 늘려보는 기회로 만들어보자고 약속한다.",
"방학기간에는 지점 오픈 시간이 길어지기 때문에 매니저의 출근 시간이 달라질 수 있다. 매니저의 방학 출근 시간을 잘 전달하여 매니저가 없더라도 학생이 당황하지 않고 바로 공부할 수 있도록 한다."
]
},
{
"title": "공부 습관 및 태도 개선하기",
"items": [
"학습적인 양이 늘어나는 것도 중요하지만 제대로 된 학습 습관과 태도 개선을 할 수 있는 시기이므로 꼭 행동 상담을 진행한다.",
"상담을 통해 현재의 나의 공부 습관 및 태도와 방학 후에 보고 싶은 나의 공부 습관과 태도에 대해 적어보고 꼭 이룰 수 있도록 응원해준다.",
"평소 행동 관리가 힘들었던 학생의 경우, 방학을 이용하여 다양한 방법을 시도해보고 적용시켜볼 수 있도록 게임이나 미션처럼 만들어 실천해본다."
]
}
]
},
{
"when": "방학 전",
"topic": "학부모 관리",
"sections": [
{
"title": "방학 전략 공유 및 방학 프로그램 안내",
"items": [
"기말고사 분석 상담을 할 때 방학 전략이나 계획을 공유하는 것이 자연스럽고 좋다.",
"만약 그 전에 진행을 못 했다면, 방학 전에는 반드시 학부모 내방상담을 진행하도록 한다.",
"방학부터 다음 학기까지의 포트폴리오를 준비하여 큰 계획을 잡고 방학 동안 집중할 구체적인 전략과 계획에 대해 공유한다.",
"보통 학부모님은 선행 학습 그리고 취약 파트에 대한 후행 학습을 원하지만, 안다고 넘겨짚지 말고 다시 학부모님의 니즈를 파악한다.",
"기말고사 분석을 바탕으로 부족했던 과목이나 보완해야 할 과목을 어떤 방법으로 학습시키고 관리할지에 대해 자세하게 설명해드려 다른 사교육을 생각하지 않도록 한다.",
"방학을 맞이하여 특별하게 준비한 방학 프로그램 및 세미나 안내문을 드려 자세하게 설명하고 학생에게 꼭 필요함을 강조하여 추천한다."
]
},
{
"title": "학부모 협조 요청",
"items": [
"학생이 장시간 머물기 때문에 가정에서는 공부에 대한 스트레스를 최소로 하고, 정서적 케어로 학생에 대한 응원과 격려의 메시지를 주라는 요청을 한다.",
"등원까지는 학부모님께서 최대한 협조해주셔야 함을 당부하고 등원 관리는 특별히 신경 써달라고 한다.",
"학생의 변화는 단기간에 생기는 것이 아님을 강조하고, 학부모님의 인내심과 믿음이 절대적으로 필요하므로 시간을 갖고 기대려 주시길 부탁한다."
]
}
]
},
{
"when": "방학 첫 주",
"topic": "방학관리 초기장악",
"sections": [
{
"title": "방학 적응도 체크",
"items": [
"방학 시간표로 바뀐 후 에듀플렉스 생활에 대한 소감을 물어본다",
"새롭게 바뀐 등. 하원 시간, 학습 계획, 교재 등에 대해 이야기 나누면서 방학학습 적응도를 체크한다.",
"방학 전 상담에서 세운 목표를 다시 한 번 상기시켜 주며, 첫 단추를 잘 끼워야 방학 마무리까지 목표를 달성할 수 있음을 강조한다.",
"방학 이벤트에 대한 소개도 다시 하며 방학 동안 에듀플렉스 생활에 대한 기대감을 갖고 공부할 수 있도록 돕는다.",
"갑자기 늘어난 학습 시간에 힘들어 하거나 지루해할 수 있으므로 수시로 학생의 표정이나 학습실 태도 등을 살펴 힘들진 않은지, 집중은 잘 되는지 등 코멘트 한다.",
"일주일 간, 학습에 임하는 마인드나 태도 등에서 잘 적응하고 있는 부분과 개선해야 할 부분을 파악하여 남은 방학 기간 동안 유의미한 학습을 할 수 있도록 상담한다."
]
},
{
"title": "교재 점검",
"items": [
"방학 시작과 함께 교재 준비가 모두 완료되었는지 점검한다. 준비되지 않은 경우, 반드시 학생, 학부모 모두에게 다시 안내하여 빠른 시일 내에 교재가 준비될 수 있도록 전달한다.",
"학생이 교재를 미처 준비하지 못했을 경우를 대비하여 매니저는 필요한 부분만 미리 복사해둔다.",
"방학 첫 주에는 S/C 시간이나 상담시간에 교재 진행 방법을 상세하게 안내한다.",
"단순히 분량만 일러주는 것이 아니라 학습법과 점검 방식까지도 정확하게 알려주어 대충 공부해오지 않도록 한다.",
"챔프길잡이나 워크시트 등을 활용한 학습에서 학생이 제대로 해오지 않을 경우, 매니저가 어떻게 공부하는 것인지 함께 작성하며 예시를 보여주도록 한다."
]
},
{
"title": "프로그램 재안내",
"items": [
"지점에서 진행하는 학습 프로그램의 경우, 시작 시간, 진도표, 진행 방식을 재안내하여 학생이 우왕좌왕하는 일이 없도록 사전에 체크한다.",
"지점 세미나가 있는 요일과 시간도 다시 안내하고 반드시 참석할 수 있도록 유도한다.",
"어떤 주제의 세미나인지 모르고 참석하는 학생들이 있으므로 매니저는 세미나 내용에 의미부여를 하고 기대감을 갖고 들어갈 수 있도록 한다.",
"동기부여 이벤트나 프로그램도 다시 한 번 상기시켜 목표한 바를 달성할 수 있도록 격려하고, 열심히 참여하는 경우 매니저는 놓치지 않고 반드시 칭찬해 행동이 지속될 수 있도록 한다."
]
},
{
"title": "학습 계획 성취도 점검",
"items": [
"사전에 학생과 작성한 주간시간표, 텀스케줄러, 각종 학습자료 등을 확인하고 최대한 계획을 지키도록 유의한다.",
"방학식 날 받은 가정통신문 또는 학교 게시판에 들어가 방학 과제 유무를 파악하고, 에듀플렉스에서 할 부분이 있다면 텀스케줄러에 반영시키도록 한다.",
"방학 첫 주부터 계획이 지켜지지 않고 늘어지는 경우, 관리가 허술하다 느낄 수 있으므로 반드시 매니저의 꼼꼼한 체크가 필요하다.",
"특히 첫 주에는 개별지도 콤마 시간과 교재, 진도, 숙제 등을 더 면밀히 파악하여 학생, 학부모에게 피드백 할 수 있도록 한다.",
"개선되어야 할 내용은 교실장과 튜터에게도 꼭 전달되도록 한다.",
"인강 학습을 병행하는 학생은 미리 세운 인강 계획도 밀리고 있진 않은지 매일 점검하고, 수동적으로 듣기만 하지 않도록 인강용 필기 노트에 내용을 요약하면서 들을 수 있도록 강조한다.",
"사전에 바뀌는 등원 시간에 대해 안내하였어도 첫 주에는 지켜지지 않을 수 있으므로 여러 차례 다시 안내하도록 한다.",
"일주일 간 학습을 진행하면서 주간시간표나 텀스케줄러에서 수정할 부분이 있다면 빠르게 수정하여 학습 시간이나 분량, 진도 순서 등 조정하도록 한다."
]
},
{
"title": "시간관리",
"items": [
"사전에 바뀌는 등원 시간에 대해 안내하였어도 첫 주에는 지켜지지 않을 수 있으므로 여러 차례 다시 안내하도록 한다.",
"등원 시간을 안 지켰을 때, 바로 적절한 피드백을 하지 않으면 방학 내내 시간 관리가 이루어지지 않을 수 있다. 반드시 약속을 지키도록 당부하고 학부모에게도 도움을 요청한다.",
"방학시간표를 숙지할 때까지 학습시간과 쉬는 시간, 식사 시간 등을 계속 상기시켜준다.",
"긴 시간 집중을 어려워하는 학생은 매니저가 분절 체크를 하여 학습실에서 혼자 방치되지 않도록 주의한다."
]
},
{
"title": "행동습관 개선",
"items": [
"방학 동안은 자가학습시간이 늘어남에도 행동 관리가 되지 않으면 에듀플렉스에 오래 머무르는 만큼의 학습이 이루어지지 않는다. 따라서 학습실 순회나 수시 점검을 통해 방해되는 행동요소를 계속 관리한다.",
"에듀플렉스에서의 학습만큼 가정에서의 습관이나 행동 개선도 중요하다. TV시청 시간, 휴대폰 사용 시간, 게임 시간 등을 체크하여 방학 초기에 교정할 수 있도록 한다.",
"가정 학습이나 행동 습관 개선은 학생과 목표를 설정한 부분에 대해 학부모에게도 어필하여 협조를 요청한다. 추후 지켜지고 있는지 등을 학부모 상담 때 수시 확인한다."
]
},
{
"title": "학부모 상담",
"items": [
"방학 첫 주, 학생의 방학 학습 적응도를 전달하는 상담을 진행한다. 이 때, 교재 준비여부, 등원 시간관리 등 학부모가 챙겨주어야 할 부분도 안내한다.",
"방학 커리큘럼을 다시 한 번 알려주면서 첫 주 학습한 내용을 바탕으로 중간중간 수정해야 할 전략이 있다면 학부모에게도 적극 공유할 것임을 전달한다.",
"방학 첫 주는 신규학생을 한 번에 여러 명 받을 가능성이 많아 자칫 기존 학생들의 관리에 소홀해질 수 있다. 신경 쓰이는 학생이 있다면 학부모에게 혹시 불만을 이야기하진 않았는지 물어본다.",
"이 때, “제가 신규 학생을 많이 받아서 요즘 OO를 잘 못 봐줬거든요.”와 같이 말하지 않도록 주의한다. “방학이 되면서 평소와 조금 다르게 느낄 수 있는데 OO가 특별히 이야기한 건 없나요?” 처럼 돌려 물어야 한다.",
"방학 시작 후에 시간 계획이나 사교육 현황이 달라지는 경우도 있으므로 반드시 확인하고, 여행이나 기타일정으로 결석하는 일은 없는지도 물어 계획에 반영한다."
]
}
]
},
{
"when": "방학 중",
"topic": "방학관리 중간 점검",
"sections": [
{
"title": "세미나/상담 중간 점검",
"items": [
"세미나를 담당한 매니저에게 학생의 참여 태도, 표정, 활동 과정이 어땠는지 물어보고, 학생의 참여도, 니즈, 이슈 등에 대해 파악한다.",
"세미나가 끝난 후에는 학생에게도 꼭 어땠는지를 물어보고 도움이 더 필요한 경우에는 개별 상담으로 연결하여 학생의 궁금증을 해소 하도록 도움을 준다.",
"방학 동안 상담은 1회차 상담 이후 학생의 반응을 보면서 조금 더 깊이 있는 내용으로 2회차 이어서 가던지, 필요에 따라서는 다른 상담 주제로 수정하여 진행한다.",
"방학 상담으로 진로나 진학 방향을 새롭게 설정한 학생이라면, 매니저는 도움이 될만한 유용한 정보나 믿을만한 자료를 찾아 학생에게 제시해주면서 앞으로 진짜 목표를 될 수 있도록 도와준다."
]
}
]
},
{
"when": "방학 중",
"topic": "정신관리",
"sections": [
{
"title": "목표 점검 및 응원 메시지 전달",
"items": [
"방학 목표를 계속 상기시키면서, 매일 꾸준히 실천해 나가는 것이 목표 달성에 얼마나 중요한 영향을 미치는 지에 대해 전달한다.",
"일주일에 1-2회 정도 수시로 목표 점검을 하고 그 목표가 잘 달성될 수 있도록 매니저는 긍정적인 멘트와 응원의 메세지를 전달하여 동기부여 해준다.",
"중간 점검을 할 때에는 학생이 성실히 이행한 부분에대해서는 조금 오버스럽게 칭찬해주어 성취감을 맛볼 수 있도록 한다.",
"처음에 세운 학생의 각오나 목표가 상황에 따라 지켜지기 힘들다면 학생과 상담을 통하여 수정하고, 남은 기간 동안이라도 잘 달성할 수 있도록 한다."
]
}
]
},
{
"when": "방학 중",
"topic": "학습관리",
"sections": [
{
"title": "학습 계획 수행도 점검",
"items": [
"방학 학습 중간 점검은 진행된 학습을 되짚어보고 남은 기간 동안 더 알차게 보내기 위한 것임을 학생에게 미리 설명해준다.",
"방학 텀스케줄러, 주간계획표, 학습 워크시트 및 노트, 학습 교재 등 방학 학습과 관련된 자료들을 모두 가져오도록 하여 점검한다.",
"텀스케줄러와 교재를 같이 직접 살펴보며, 현재까지 진행된 진도가 계획된 진도와 어느 정도 차이가 나는지 확인한다.",
"학습 속도가 더디거나 계획이 밀린 경우, 학생과 함께 그 원인이 무엇인지 찾아본다.",
"계획이 밀린 경우, 무턱대고 학습량을 줄이거나 빼지 말고, 우선 매일 1-2시간 학습 시간을 늘려 진도를 따라가거나 주말에 따로 보충 시간을 넣어 최대한 맞출 수 있도록 시간 조정을 해준다.",
"만약 학습 시간을 늘리는 것이 불가능하면 방학 계획의 일부를 수정한 후, 남은 방학은 잘 지킬 수 있도록 응원의 메시지를 꼭 전달한다."
]
},
{
"title": "학습 방법 점검",
"items": [
"학습 교재와 학습 워크시트, 노트를 살펴보며 방학 초기에 전달한 정확한 학습 방법으로 학습을 하고 있는지 점검한다.",
"매니저가 알려준 학습 방법대로 잘 하고 있다면 그 부분에 대해 아낌없이 칭찬하고, 이대로 꾸준히 잘 한다면 방학이 끝날 때쯤 어떤 부분이 좋아질지에 대해 기대감과 함께 긍정적인 메시지를 준다.",
"반대로 학생이 잘못된 학습 방법으로 하고 있는 경우에는 효과적인 학습이 이루어질 수 없을 뿐만 아니라 학생의 취약한 부분에 대한 보완할 수 없게 됨을 잘 설명한다.",
"학생이 학습법을 자주 잊어버리는 경우, 과목별/교재별 효과적인 학습법에 대해 설명해주면서 학생이 직접 손으로 정리하도록 하고, 그 내용을 교재 앞에 붙여주어 학습할 때마다 참고하도록 한다."
]
},
{
"title": "학교 과제 수행도 점검",
"items": [
"방학 과제는 가정에서 수행할 수 있는 과제와 현장 학습이 필요한 과제가 있으므로 미리 계획한대로 잘 진행되고 있는지 점검한다.",
"방학 과제의 경우 계속 밀리다가 개학 전날 몰아서 할 수 있으므로, 방학 과제 점검일을 정해 정기적으로 점검해야 한다."
]
},
{
"title": "고등 모의고사 관리",
"items": [
"방학 동안 고등학생은 필히 정기적인 모의고사 풀이와 분석을 진행하여 모의고사에 대비하는 것이 필요하다.",
"모의고사 풀이는 집에서 개인적으로 하는 것보다는 지점 내에서 시험 분위기나 환경을 조성하여 실제 모의고사 시간에 맞춰 진행하도록 한다.",
"모의고사 풀이 후 채점과 분석 시트 작성은 학생이 직접 하도록 하고, 매니저와는 모의고사 분석 상담을 꼭 진행한다. 이때 모의고사 시험지와 분석 시트는 꼭 가져오도록 한다.",
"학생 스스로 체크한 분석 시트를 바탕으로 과목별 어떤 영역에서 오답이 많은지 확인하고, 그 원인은 무엇인지 함께 이야기를 나눈다.",
"단, 학생이 잘 못 짚거나 오답의 원인을 찾지 못할 때는 매니저가 좀더 정확하게 분석하여 피드백 주고, 그것과 연관시켜 다음 학습 계획에 대해서 전달한다.",
"단순히 모의고사 점수 또는 등급만 확인하고 상담이 끝나면 학생의 불안감이 커질 수 있으므로, 매니저는 부족한 과목, 영역에 대한 전략이나 방법까지 전달하여 더 열심히 공부할 수 있는 계기가 될 수 있도록 한다.",
"모의고사는 1회로 끝나는 것이 아니라, 2회 또는 3회 이상으로 진행하고 그 점수나 등급의 변화를 모의고사 그래프에 기록하여 추이를 확인할 수 있도록 한다.",
"중위권 이상의 학생이라면 현재 모의고사 등급 및 백분위로 진학 가능한 대학을 확인하고, 앞으로의 진학 목표 설정하는데 참고한다."
]
},
{
"title": "방학 프로그램 및 이벤트 점검",
"items": [
"방학 프로그램은 개별지도와 함께 우선 순위에 두고 잘 진행되고 있는지 점검한다.",
"방학 프로그램 중간에 들어가는 학생이나 개인 스케줄로 인해 진행이 되지 못한 경우, 주중에 학습 시간을 확보하거나 주말에 보충할 수 있도록 스케줄을 조정한다.",
"프로그램 중간 점검은 필요에 따라서 테스트나 퀴즈를 진행하여 학생의 성취도 및 이해도를 파악하는데 참고하기도 한다.",
"방학 프로그램과 함께 이벤트 참여도 수시로 점검하고 원활하게 진행하도록 한다.",
"방학 초반에는 이벤트 참여가 잘 되다가 중간에 늘어지거나 소홀히 할 수 있기 때문에 그런 학생의 경우에는 이벤트를 진행하는 이유와 학생에게 도움이 되는 부분을 다시 설명한다.",
"특히 이벤트는 또래 친구들과 경쟁적으로 참여하며 재미를 느끼게 하고, 학생의 행동 변화까지 가능하도록 하므로 중도에 포기하지 않도록 잘 독려한다."
]
}
]
},
{
"when": "방학 중",
"topic": "행동관리",
"sections": [
{
"title": "시간 관리",
"items": [
"방학 전에 시간 관리에 대해 거듭 강조하고 지점 규칙을 잘 지킬 것을 약속하지만, 방학 중반쯤 되면 서서히 흐트러지므로 잘 관찰하여야 한다.",
"특히 식사 시간에 나갔던 학생이 제 시간에 들어오는지 꼭 확인하고, 중간에 무단 이탈을 하지 않도록 수시로 점검하여야 한다."
]
}
]
},
{
"when": "방학 중",
"topic": "학부모 관리",
"sections": [
{
"title": "핵심 내용 공유",
"items": [
"학생들은 방학이 되면 늦잠과 자유 시간에 대한 기대감이 있다. 그렇기 때문에 에듀플렉스에 꾸준히 등원하여 공부하는 것은 매우 기특하고 의미 있는 행동임을 학부모가 인지할 수 있도록 전달한다.",
"방학 중간 학생에게 찾아올 수 있는 슬럼프 등의 가능성에 대해서도 미리 공유하고, 매니저가 어떻게 대비할 것인지를 같이 안내하여 학부모의 불안감을 낮춘다.",
"방학 하기 전에 파악한 학부모 니즈가 잘 반영되고 있음을 전달해준다.",
"혹시 잘 안 된다고 있다면 무조건 잘되고 있다고 둘러대기 보다는 잘 진행되지 못하는 이유를 공유하면서 다음 개선책에 대해서도 전달한다.",
"내방 오실 때를 대비하여 방학 동안 학생과 진행했던 상담 및 세미나 워크시트, 노트, 방학 프로그램 자료 등을 잘 보관하였다가 보여드린다."
]
},
{
"title": "학부모 도움 요청",
"items": [
"방학 프로그램이 진행되고 있는 과정을 수시로 전달하고 학생의 성취도 변화에 대해서도 공유한다.",
"방학 중 새롭게 파악한 학생의 이슈가 있다면 빠르게 공유하여 그 부분을 어떻게 개선해 나갈 것인지에 대해 전달한다.",
"가정 학습, 학교 방학 과제 계획에 대해 공유하고, 필요한 경우, 학부모님께 숙제 관리나 점검의 미션 제시를 하여 도움을 요청한다."
]
}
]
},
{
"when": "방학 마지막 주",
"topic": "방학 점검 및 마무리",
"sections": [
{
"title": "학습 계획 점검",
"items": [
"텀스케줄러를 보면서 방학 동안 진행된 전체 학습을 점검한다.",
"학습한 교재 및 노트를 모두 가져 오게 하여 텀스케줄러를 보면서 진도가 맞는지 하나씩 점검한다.",
"진도가 늦어진 경우에는 이를 보완하기 위해 방학 마지막 주에 최대한 목표 진도를 달성할 수 있도록 학습 시간을 1-2시간 늘리거나 그게 힘든 학생은 주말 동안 보완할 수 있게 스케줄 수정을 한다."
]
},
{
"title": "교재 마무리 및 분석",
"items": [
"방학 시작 전에 하기로 했던 교재는 반드시 선정한 이유가 있다. 학생의 어떤 부분을 보완하기 위한 것이였는지를 꼭 다시 물어본다.",
"현재 그 부분이 어떻게 보완되고 있는지 정확하게 전달하면서 성취감을 주도록 한다.",
"다만, 학생이 전혀 느끼지 못한다면 콕 짚어서 얘기해주고 학생이 인지할 수 있게 도와준다.",
"원래는 방학 기간 내에 끝내기로 하였지만 끝내지 못한 경우는 남은 분량에 따라 어떻게 할지 결정 짓는다.",
"남은 분량이 1-2주 연장하여 끝낼 수 있는 분량이라면 마지막 주에 잘 마무리해서 끝내도록 우선 순위에 두고 학습할 수 있도록 조절한다.",
"단, 1/3이상 남았다면 주말 마다 일정 부분을 학습 시킬 것인지 아니면 다음 방학 기간에 그 교재를 이어갈지 이야기하고 학생의 의견을 충분히 반영한 후 결정하도록 한다"
]
},
{
"title": "학습 행동 및 태도 변화",
"items": [
"에듀플렉스 등원해서 하원 할 때의 학습한 시간을 매일 기록하고, 양적인 학습시간이 얼마나 되는지 스스로 체크하게 끔 한다.",
"인내와 노력의 대가는 새 학기가 시작되면 반드시 올 것이라는 말을 전달하고 계속 잘 이어나가서 성적 향상이라는 기대감을 갖게 만든다.",
"방학을 보내면서 긍정적으로 바뀐 행동이나 습관 및 태도에 대한 아낌없이 칭찬을 해주고 그로 인해 학습에도 큰 효과가 있음을 연관시켜 학생이 공감할 수 있도록 자세하게 설명해준다.",
"변화된 행동이 새 학기 이후에도 잘 이어갈 수 있게 계속 관찰하면서 방학 전에 약속한 보상이 있다면 꼭 들어주도록 한다."
]
},
{
"title": "개별지도 진도 점검 및 진단평가",
"items": [
"방학 동안 개별지도에서는 수학은 한 학기 또는 1년치의 선행 학습을 진행하고, 영어는 기본 문법서를 1회독 진행하는 경우가 많은데, 심화 학습 보다는 기본 개념을 잘 이해하고 있는지 점검하는 것을 목표로 하고 진행한다.",
"방학 진도가 거의 마무리 될 쯤, 개별지도를 한 과목은 진단평가를 봐서 지금까지의 성취도 점검을 한다.",
"성취도 점검 후에 부족한 파트는 먼저 학생과 상담 한 후에 교실장에게 전달하여 남은 기간 동안 최대한 보완할 수 있도록 도와준다.",
"이 부분은 학부모에게도 반드시 공유하되, 그 후에 대안 방안까지도 함께 전달하여 불안감을 최소화시키고, 혹시나 다른 사교육을 생각하지 않도록 한다."
]
},
{
"title": "학교 숙제 점검",
"items": [
"과목별로 방학 숙제를 주는 경우가 있기 때문에 개학 하기 전에 다 끝냈는지 확인한다.",
"특히 방학 숙제는 새 학기 수행평가에 반영될 수 있기 때문에 끝내지 못했을 경우, 스케줄 조절을 하여 개학 전에 모두 끝낼 수 있도록 한다.",
"집에서 가능한 숙제는 집에서 하게 하되, 학부모님에게 도움을 요청하여 마무리 할 수 있게 한다."
]
}
]
},
{
"when": "방학 마지막 주",
"topic": "방학 돌아보기",
"sections": [
{
"title": "방학 돌아보기",
"items": [
"에듀플렉스에서 보낸 방학 돌아보는 시간을 꼭 갖고 EMS ONEDB에 들어가서 ‘새 학기 맞이하기’ 상담 회기를 활용하여 상담을 진행한다.",
"자칫 상담이 ‘방학 어땠어? 라고 물어보고 끝나지 않도록 주의하고 준비한 워크시트를 구체적으로 쓰도록 한다.",
"정신/학습/행동 각 영역을 모두 하나씩 되돌아보고 목표 달성을 한 것은 칭찬을 해주고 그에 상응하는 보상도 해준다.",
"목표 달성을 하기 못한 영역은 아쉽다는 표현과 함께 어떤 이유로 달성하지 못했는지를 생각해보게 하고 다음 방학에는 꼭 달성하자는 응원과 격려를 해준다."
]
},
{
"title": "학부모 상담",
"items": [
"방학 동안 수시로 전화를 드려 진행 상황을 공유했더라도 방학 마지막 주에는 학부모 내방을 요청 드려 꼭 다시 전달한다. 내방이 힘들 경우에는 전화 상담을 진행한다.",
"상담 시 방학 동안 학생의 변화된 부분과 실제로 학습한 교재나 워크시트를 보여주며 가정에서도 꼭 칭찬해줄 것을 당부한다. 그러면서 자연스럽게 새 학기 전략과 계획에 대해서도 공유한다."
]
}
]
},
{
"when": "개학 1주",
"topic": "새 학기 준비",
"sections": [
{
"title": "새 학기 다짐 및 목표 설정",
"items": [
"새 학기를 맞이하여 각오와 다짐을 하는 상담을 진행한다.",
"정신/학습/행동 영역으로 나누어 구체적으로 3가지씩 정해서 목표선언서를 작성하고 2부를 더 복사한다.",
"목표선언서 1장은 매니저가 갖고 1장은 학습실 책상, 1장은 집 책상에 붙여서 수시로 목표를 확인할 수 있게 한다."
]
},
{
"title": "등원 및 시간 관리",
"items": [
"개학 이후에는 학교 행사나 방과 후 또는 동아리 입과 등으로 등원 시간이 불규칙 해질 수 있다. 무엇보다 에듀플렉스 등원 시간 확보가 가장 중요하기 때문에 초반에 잘 세팅하는 것이 필요하다.",
"5일 관리가 아닐 경우, 오프데이가 수시로 바뀌지 않도록 당부하고 잘 지키도록 한다.",
"학교 행사로 늦어질 경우에는 학부모가 대신 연락하는 것이 아니라 학생이 직접 매니저에게 연락을 하여 늦는 이유를 설명하고, 늦게라도 등원하는 것이라고 전달한다.",
"담임 선생님에 따라 방침은 다르나, 반 분위기에 휩쓸려 덜컥 방과 후 수업이나 야자를 신청하지 않도록 미리 단속해야 하고, 에듀플렉스 등원이 가장 우선시 되도록 강조한다."
]
},
{
"title": "새 학기 전략 세우기",
"items": [
"방학 동안 학습한 것을 기반으로 새 학기 전략 과목 및 노력해야 할 행동이나 태도에 대하여 이야기하여 한 학기의 전략을 세우도록 한다.",
"학생과 세운 전략은 바로 학부모님 내방 또는 전화 상담을 하여 전달한다.",
"특정 부분은 학부모님에게 도움을 요청하고, 역할을 드려 매니저와 함께 관리하도록 한다."
]
},
{
"title": "주간시간표/텀스케줄러 작성",
"items": [
"학기가 시간되면 정규 시간표가 나오기 전에 1-2주 정도 사용할 임시 시간표가 나올 수 있다.",
"일단 그 시간표에 맞춰 주간시간표와 텀스케줄러를 작성한 후에, 정규 시간표가 나오면 다시 스케줄 수정을 하도록 한다.",
"학기가 바뀌면서 교과서 출판사를 미리 조사하여 교재를 준비한다.",
"과목별로 자습서, 평가문제집, 유형문제집, 기출문제집 등으로 필요한 교재를 정리하여 학생에게 준비해오도록 전달한다.",
"교재 준비가 잘 안 되는 학생의 경우에는 계속 기다리지 말고 학부모님과 직접 통화한 후에 문자로 교재리스트를 보내서 준비하도록 한다.",
"그것도 안 되는 경우에는 매니저가 인터넷 서점에서 필요한 교재를 주문하고, 학부모님에게 입금 요청을 하거나 학생 편에 보내달라고 정중히 부탁한다."
]
},
{
"title": "과목별 학습법 전달",
"items": [
"방학 동안은 주로 수학과 영어 과목에 집중하기 때문에 과목별 학습법을 잊어버릴 수 있다.",
"CHAMP 학습법을 전달하고 노트 필기는 챔프길잡이를 활용하여 작성하는 방법을 다시 한번 전달한다.",
"새 학기 첫 수업부터 놓치지 않고 집중하는 것은 한달 뒤에 있을 시험에 얼마나 큰 영향을 주고 중요한지를 꼭 이해시키도록 한다.",
"그 날 배운 주요 과목은 에듀플렉스 오자마자 바로 복습 할 것을 강조한다.",
"당일 복습이 되지 않을 경우에는 되도록 그 주를 넘기지 않는 것을 원칙으로 한다."
]
},
{
"title": "학부모 상담",
"items": [
"학부모 상담은 방학 마지막 주 또는 개학 첫 주에 반드시 내방 상담으로 진행한다.",
"방학 마지막 주에 내방 상담을 하여 새 학기 전략을 언급했을 지라도, 수정된 계획이나 전략을 참고하여 또다시 같은 얘기를 반복 전달하는 것이 필요하다.",
"개학 첫 주에는 특히 스케줄 변동이 많기 때문에 초반에 학부모님께 시간 맞춰 등원시켜달라는 것을 당부하여 시간 확보를 강조한다.",
"방학 동안에는 수학과 영어 과목에 집중했다면 개학 이후에는 주요 과목을 학습하되, 학생에 따라 전략 과목을 정하고 우선 순위를 꼭 전달한다.",
"학생과 상담한 새 학기 목표 및 전략을 공유하면서 중간고사까지 자연스럽게 연결시켜서 학부모님의 불안한 마음을 안심시켜 드린다."
]
}
]
}
]
};

const VAC_ROLES = [["room", "교실장"], ["coach", "코칭매니저"]];
const VAC_DEFAULT_SEASON = "2026 겨울방학";
const vacView = {}; // section.key -> { season, branchId, role, grp, q, todo }

function vacStyle() {
  if (document.getElementById("vacStyle")) return;
  const s = document.createElement("style");
  s.id = "vacStyle";
  s.textContent = `
.vac-bar{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin-bottom:16px}
.vac-seg{display:flex;flex-wrap:wrap;gap:6px}
.vac-seg button{border:1.5px solid var(--border);background:#fff;border-radius:999px;padding:7px 15px;font-size:13.5px;font-weight:700;cursor:pointer;color:var(--text-main)}
.vac-seg button.on{background:var(--blue-deep);border-color:var(--blue-deep);color:#fff}
.vac-board{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-bottom:18px}
.vac-br{background:#fff;border:1px solid var(--border);border-radius:12px;padding:12px 14px;text-align:left;cursor:pointer;font:inherit}
.vac-br.on{border-color:var(--blue-deep);box-shadow:0 0 0 2px var(--blue-deep) inset}
.vac-br h4{margin:0 0 6px;font-size:14.5px}
.vac-row{display:grid;grid-template-columns:5.2em 1fr 3em;gap:8px;align-items:center;font-size:12px;color:var(--text-muted);margin-top:3px}
.vac-row i{display:block;height:7px;border-radius:9px;background:#E6EFE0;overflow:hidden}.vac-row i s{display:block;height:100%;background:var(--blue-bright)}
.vac-row em{font-style:normal;text-align:right;font-weight:700;color:var(--text-main)}
.vac-tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:14px}
.vac-tab{flex:none;border:1.5px solid var(--border);background:#fff;border-radius:10px;padding:6px 13px;text-align:left;line-height:1.3;cursor:pointer;font:inherit;font-size:13.5px;font-weight:700}
.vac-tab small{display:block;font-size:11.5px;color:var(--text-muted);font-weight:600}
.vac-tab.on{background:var(--text-main);border-color:var(--text-main);color:#fff}.vac-tab.on small{color:#fff;opacity:.8}
.vac-card{background:#fff;border:1px solid var(--border);border-radius:var(--radius,14px);padding:16px 20px;margin-bottom:14px}
.vac-ch{display:flex;justify-content:space-between;align-items:baseline;gap:10px;border-bottom:1px solid var(--border);padding-bottom:8px}
.vac-ch h3{margin:0;font-size:17px}.vac-ch span{font-size:12.5px;color:var(--text-muted);font-weight:700}.vac-ch span.done{color:var(--green-deep)}
.vac-card h5{margin:14px 0 2px;font-size:13px;color:var(--blue-deep)}
.vac-card ul{list-style:none;margin:0;padding:0}
.vac-card li label{display:grid;grid-template-columns:24px 1fr;gap:6px;padding:6px 4px;border-radius:8px;cursor:pointer;font-size:13.5px;line-height:1.6}
.vac-card li label:hover{background:#F4F9EF}
.vac-card li input{width:17px;height:17px;margin:3px 0 0}
.vac-card li.on .tx{color:var(--text-muted);text-decoration:line-through}
.vac-card li .vac-who{display:block;font-size:11.5px;color:var(--green-deep);font-weight:700}
.vac-card li.ro label{cursor:default}
.vac-card textarea{width:100%;min-height:64px;margin-top:10px;border:1.5px dashed var(--border);border-radius:8px;padding:8px 10px;font:inherit;font-size:13px;resize:vertical;background:#FBFEFA}
.vac-tools{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}
.vac-tools input[type=search]{flex:1 1 220px;border:1.5px solid var(--border);border-radius:8px;padding:8px 12px;font:inherit;font-size:13.5px}
.vac-note{font-size:12px;color:var(--text-muted);margin:-8px 0 14px}
.vac-panel{margin-top:22px}
.vac-ph{display:grid;grid-template-columns:auto auto 1fr;gap:12px;align-items:center;padding:10px 0 10px;border-top:3px solid var(--blue-deep);margin-bottom:10px}
.vac-panel+.vac-panel .vac-ph{border-top-color:var(--magenta-bright)}
.vac-ph h2{margin:0;font-size:19px}.vac-ph span{font-size:13px;font-weight:700;color:var(--text-muted)}
.vac-ph i{display:block;height:8px;border-radius:9px;background:#E6EFE0;overflow:hidden}.vac-ph i s{display:block;height:100%;background:var(--blue-bright)}
`;
  document.head.appendChild(s);
}

export async function renderVacationChecklist(main, deps) {
  const { state, db, doc, setDoc, section, COLOR_HEX, fetchDocs, escapeHtml, showToast, branches } = deps;
  vacStyle();
  const esc = v => escapeHtml(String(v ?? ""));
  const isLeader = state.profile.role === "leader";
  const isViewer = state.profile.role === "viewer";
  const myBranchId = state.profile.branchId;
  const writableAll = section.writable === "all";
  const canEditBranch = bid => !isViewer && (isLeader || (writableAll && bid === myBranchId));
  const seasonsDocId = `vacs_${section.folderId}`;

  // 원장님은 자기 지점부터, 팀장·뷰어는 첫 지점부터
  const v = vacView[section.key] || (vacView[section.key] = {
    branchId: (!isLeader && !isViewer && branches.some(b => b.id === myBranchId)) ? myBranchId : (branches[0]?.id || ""),
    grp: { room: 0, coach: 0 }, q: "", todo: false, season: ""
  });

  main.innerHTML = `<div class="page-header">
      <div><h1><span class="badge" style="background:${COLOR_HEX[section.color]}"></span>${esc(section.label)}</h1>
      <p>${esc(section.desc)}</p></div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <select id="vacSeason" style="padding:7px 10px;border-radius:8px;border:1.5px solid var(--border);font:inherit;font-size:13.5px;"></select>
        ${isLeader ? `<button class="btn secondary small" id="vacAddSeason">+ 시즌</button>` : ""}
        <button class="btn secondary small" id="vacReload">새로고침</button>
      </div>
    </div>
    <div id="vacWrap">불러오는 중...</div>`;

  let docs = [];
  try {
    docs = (await fetchDocs(section)).filter(d => d.kind === "vacation" || d.kind === "vacationSeasons");
  } catch (err) {
    document.getElementById("vacWrap").innerHTML = `<div class="empty-state">불러오지 못했습니다: ${esc(err.message)}</div>`;
    return;
  }
  const seasonDoc = docs.find(d => d.kind === "vacationSeasons");
  const seasons = [...new Set([VAC_DEFAULT_SEASON, ...((seasonDoc && seasonDoc.seasons) || []), ...docs.filter(d => d.kind === "vacation").map(d => d.season)])].filter(Boolean);
  if (!seasons.includes(v.season)) v.season = seasons[seasons.length - 1];

  const recs = {}; // `${season}|${branchId}|${role}` -> doc
  docs.filter(d => d.kind === "vacation").forEach(d => { recs[`${d.season}|${d.branchId}|${d.role}`] = d; });
  const keyOf = (bid, role) => `${v.season}|${bid}|${role}`;
  const docIdOf = (bid, role) => `vac_${section.folderId}_${v.season.replace(/[\/\s]+/g, "-")}_${bid}_${role}`;

  const items = {};
  VAC_ROLES.forEach(([r]) => {
    items[r] = [];
    VAC_DATA[r].forEach((p, pi) => p.sections.forEach((s, si) => s.items.forEach((t, ii) => items[r].push({ id: `${pi}-${si}-${ii}`, pi }))));
  });
  const groupsOf = r => {
    const g = [];
    VAC_DATA[r].forEach((p, pi) => { let x = g.find(a => a.when === p.when); if (!x) { x = { when: p.when, ps: [] }; g.push(x); } x.ps.push(pi); });
    return g;
  };
  const checksOf = (bid, r) => (recs[keyOf(bid, r)] || {}).checks || {};
  const doneN = (bid, r, f) => { const c = checksOf(bid, r); return items[r].filter(i => (!f || f(i)) && c[i.id]).length; };
  const totN = (r, f) => items[r].filter(i => !f || f(i)).length;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const md = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };

  const seasonSel = document.getElementById("vacSeason");
  seasonSel.innerHTML = seasons.map(s => `<option ${s === v.season ? "selected" : ""}>${esc(s)}</option>`).join("");
  seasonSel.onchange = () => { v.season = seasonSel.value; draw(); };
  document.getElementById("vacReload").onclick = () => renderVacationChecklist(main, deps);
  const addBtn = document.getElementById("vacAddSeason");
  if (addBtn) addBtn.onclick = async () => {
    const name = (window.prompt("새 시즌 이름 (예: 2027 여름방학)") || "").trim();
    if (!name || seasons.includes(name)) return;
    try {
      await setDoc(doc(db, "folderEntries", seasonsDocId), {
        folderId: section.folderId, kind: "vacationSeasons",
        seasons: [...((seasonDoc && seasonDoc.seasons) || []), name],
        updatedAt: new Date().toISOString(), title: "방학 시즌 목록"
      }, { merge: true });
      v.season = name; showToast("시즌을 추가했습니다."); renderVacationChecklist(main, deps);
    } catch (err) { alert("저장 중 오류가 발생했습니다: " + err.message); }
  };

  async function save(bid, role, patch) {
    const b = branches.find(x => x.id === bid);
    const payload = {
      folderId: section.folderId, kind: "vacation", season: v.season, role,
      branchId: bid, branchName: b ? b.name : "",
      title: `${v.season} ${b ? b.name : ""} ${role === "room" ? "교실장" : "코칭매니저"} 방학관리`,
      updatedAt: new Date().toISOString(), updatedBy: state.profile.name || "",
      ...patch
    };
    await setDoc(doc(db, "folderEntries", docIdOf(bid, role)), payload, { merge: true });
    const k = keyOf(bid, role);
    const cur = recs[k] || (recs[k] = { kind: "vacation", season: v.season, branchId: bid, role, checks: {}, notes: {} });
    if (patch.checks) cur.checks = { ...(cur.checks || {}), ...patch.checks };
    if (patch.notes) cur.notes = { ...(cur.notes || {}), ...patch.notes };
  }

  function panel(r, bid, editable, ql) {
    const G = groupsOf(r); if (!(v.grp[r] < G.length)) v.grp[r] = 0;
    const c = checksOf(bid, r), nt = (recs[keyOf(bid, r)] || {}).notes || {};
    const rName = VAC_ROLES.find(x => x[0] === r)[1];
    const d = doneN(bid, r), t = totN(r);
    let list = "";
    const pis = ql ? VAC_DATA[r].map((_, i) => i) : G[v.grp[r]].ps;
    for (const pi of pis) {
      const p = VAC_DATA[r][pi]; let body = "", cnt = 0, dn = 0;
      p.sections.forEach((s, si) => {
        let li = "";
        s.items.forEach((tx, ii) => {
          const id = `${pi}-${si}-${ii}`, on = c[id]; cnt++; if (on) dn++;
          if (ql && !tx.includes(ql) && !s.title.includes(ql) && !p.topic.includes(ql)) return;
          if (v.todo && on) return;
          li += `<li class="${on ? "on" : ""} ${editable ? "" : "ro"}"><label><input type="checkbox" data-vac="${id}" data-vacr="${r}" ${on ? "checked" : ""} ${editable ? "" : "disabled"}><span><span class="tx">${esc(tx)}</span>${on ? `<span class="vac-who">✓ ${esc(on.by)} · ${md(on.t)}</span>` : ""}</span></label></li>`;
        });
        if (li) body += (s.title ? `<h5>${esc(s.title)}</h5>` : "") + `<ul>${li}</ul>`;
      });
      if (!body && (ql || v.todo)) continue;
      list += `<div class="vac-card"><div class="vac-ch"><h3>${esc(p.topic)}${ql ? ` <small style="font-size:12px;color:var(--text-muted);font-weight:600;">· ${esc(p.when)}</small>` : ""}</h3>
        <span class="${dn === cnt ? "done" : ""}">${dn === cnt ? "완료 · " : ""}${dn}/${cnt}</span></div>
        ${body || `<p class="vac-note" style="margin:10px 0 0;">모두 완료했습니다.</p>`}
        ${editable ? `<textarea data-vacnote="${pi}" data-vacr="${r}" placeholder="${esc(p.topic)} 메모 — 지점 상황, 다음 할 일 (입력 칸을 벗어나면 저장)">${esc(nt[pi] || "")}</textarea>`
                   : (nt[pi] ? `<p style="margin:10px 0 0;font-size:13px;white-space:pre-wrap;background:#FBFEFA;border-radius:8px;padding:8px 10px;">${esc(nt[pi])}</p>` : "")}
      </div>`;
    }
    return `<section class="vac-panel">
      <div class="vac-ph"><h2>${rName}</h2><span>${pct(d, t)}% · ${d}/${t}</span><i><s style="width:${pct(d, t)}%"></s></i></div>
      ${ql ? "" : `<div class="vac-tabs">${G.map((g, gi) => { const f = i => g.ps.includes(i.pi); return `<button class="vac-tab ${gi === v.grp[r] ? "on" : ""}" data-vacgrp="${gi}" data-vacr="${r}">${esc(g.when)}<small>${doneN(bid, r, f)}/${totN(r, f)}</small></button>`; }).join("")}</div>`}
      ${list || `<div class="empty-state">조건에 맞는 항목이 없습니다.</div>`}
    </section>`;
  }

  function draw() {
    const wrap = document.getElementById("vacWrap");
    if (!branches.length) { wrap.innerHTML = `<div class="empty-state">표시할 지점이 없습니다.</div>`; return; }
    const bid = v.branchId, editable = canEditBranch(bid);
    const bName = branches.find(b => b.id === bid)?.name || "";
    const ql = v.q.trim();
    const d = doneN(bid, "room") + doneN(bid, "coach"), t = totN("room") + totN("coach");

    wrap.innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><div class="label">${esc(bName)} 진행률 (교실장 + 코칭매니저)</div><div class="value">${pct(d, t)}%</div></div>
        <div class="stat-card"><div class="label">완료 항목</div><div class="value">${d} / ${t}</div></div>
        <div class="stat-card"><div class="label">4개 지점 전체 평균</div><div class="value">${pct(branches.reduce((s, b) => s + doneN(b.id, "room") + doneN(b.id, "coach"), 0), branches.length * t)}%</div></div>
      </div>
      <div class="vac-board">${branches.map(b => `<button class="vac-br ${b.id === bid ? "on" : ""}" data-vacbr="${esc(b.id)}"><h4>${esc(b.name)}</h4>${VAC_ROLES.map(([rk, rn]) => { const pp = pct(doneN(b.id, rk), totN(rk)); return `<div class="vac-row"><span>${rn}</span><i><s style="width:${pp}%"></s></i><em>${pp}%</em></div>`; }).join("")}</button>`).join("")}</div>
      ${editable ? "" : `<p class="vac-note" style="margin-top:0;">${isViewer ? "보기 전용 계정입니다." : (isLeader ? "" : (writableAll ? "다른 지점은 볼 수만 있습니다. 체크는 자기 지점만 할 수 있어요." : "이 폴더는 팀장만 체크할 수 있습니다. (폴더 작성 권한을 '전원 작성 가능'으로 바꾸면 원장님도 체크할 수 있어요)"))}</p>`}
      <div class="vac-tools"><input type="search" id="vacQ" placeholder="${esc(bName)} 체크리스트 검색 (예: 단원관리표, 학부모)" value="${esc(v.q)}">
        <label style="display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:600;"><input type="checkbox" id="vacTodo" ${v.todo ? "checked" : ""}> 미완료만 보기</label></div>
      ${VAC_ROLES.map(([r]) => panel(r, bid, editable, ql)).join("")}`;

    wrap.querySelectorAll("[data-vacbr]").forEach(el => el.onclick = () => { v.branchId = el.dataset.vacbr; draw(); });
    wrap.querySelectorAll("[data-vacgrp]").forEach(el => el.onclick = () => {
      v.grp[el.dataset.vacr] = Number(el.dataset.vacgrp);
      const y = el.closest(".vac-panel").getBoundingClientRect().top;
      draw();
      const r = el.dataset.vacr, idx = VAC_ROLES.findIndex(x => x[0] === r);
      const pn = wrap.querySelectorAll(".vac-panel")[idx];
      if (pn) window.scrollBy(0, pn.getBoundingClientRect().top - y);
    });
    const qEl = document.getElementById("vacQ");
    qEl.oninput = () => { v.q = qEl.value; const pos = qEl.selectionStart; draw(); const n = document.getElementById("vacQ"); n.focus(); n.setSelectionRange(pos, pos); };
    document.getElementById("vacTodo").onchange = e => { v.todo = e.target.checked; draw(); };
    wrap.querySelectorAll("[data-vac]").forEach(chk => chk.onchange = async () => {
      const id = chk.dataset.vac, r = chk.dataset.vacr, val = chk.checked;
      chk.disabled = true;
      const pn = chk.closest(".vac-panel"), y = chk.getBoundingClientRect().top;
      try {
        await save(bid, r, { checks: { [id]: val ? { by: state.profile.name || "", t: Date.now() } : null } });
        draw();
        const again = wrap.querySelector(`[data-vac="${id}"][data-vacr="${r}"]`);
        if (again) window.scrollBy(0, again.getBoundingClientRect().top - y);
      } catch (err) { chk.checked = !val; chk.disabled = false; alert("저장 중 오류가 발생했습니다: " + err.message); }
    });
    wrap.querySelectorAll("[data-vacnote]").forEach(ta => ta.onblur = async () => {
      const pi = ta.dataset.vacnote, r = ta.dataset.vacr, val = ta.value.slice(0, 2000);
      const prev = ((recs[keyOf(bid, r)] || {}).notes || {})[pi] || "";
      if (val === prev) return;
      try { await save(bid, r, { notes: { [pi]: val } }); showToast("메모를 저장했습니다."); }
      catch (err) { alert("메모 저장 중 오류가 발생했습니다: " + err.message); }
    });
  }
  draw();
}

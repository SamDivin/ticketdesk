CXX=g++
CXXFLAGS=-std=c++20 -O2 -Wall -Wextra -Werror -pedantic
all: ../native_bin/ticket_fsm
../native_bin/ticket_fsm: ticket_fsm.cpp
	mkdir -p ../native_bin
	$(CXX) $(CXXFLAGS) ticket_fsm.cpp -o $@
test: all
	../native_bin/ticket_fsm --self-test
